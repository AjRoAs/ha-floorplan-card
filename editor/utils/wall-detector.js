/**
 * Find the nearest wall segment to a point
 * @param {Array} rooms - Array of room objects with points
 * @param {Object} point - {x, y} point to check
 * @param {number} maxDistance - Maximum distance to consider (default 30)
 * @param {number} angleSnapDeg - Snap rotation to this (0=off, 15/45/90)
 * @returns {Object|null} - { roomId, segmentIndex, projectedPoint, rotation } or null
 */
export function findNearestWall(rooms, point, maxDistance = 30, angleSnapDeg = 0) {
  let nearest = null;
  let minDist = maxDistance;
  
  for (const room of rooms) {
    const points = room.points;
    for (let i = 0; i < points.length; i++) {
      const p1 = points[i];
      const p2 = points[(i + 1) % points.length];
      
      const projection = projectPointToSegment(point, p1, p2);
      if (projection && projection.distance < minDist) {
        minDist = projection.distance;
        const dx = p2[0] - p1[0];
        const dy = p2[1] - p1[1];
        let rotation = Math.atan2(dy, dx) * 180 / Math.PI;
        if (rotation < 0) rotation += 360;
        if (angleSnapDeg > 0) {
          rotation = Math.round(rotation / angleSnapDeg) * angleSnapDeg;
          rotation = rotation % 360;
        }
        nearest = {
          roomId: room.id,
          segmentIndex: i,
          projectedPoint: projection.point,
          rotation
        };
      }
    }
  }
  
  return nearest;
}

function projectPointToSegment(point, segStart, segEnd) {
  const dx = segEnd[0] - segStart[0];
  const dy = segEnd[1] - segStart[1];
  const len2 = dx * dx + dy * dy;
  
  if (len2 === 0) return null;
  
  let t = ((point.x - segStart[0]) * dx + (point.y - segStart[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  
  const projX = segStart[0] + t * dx;
  const projY = segStart[1] + t * dy;
  const distance = Math.hypot(point.x - projX, point.y - projY);
  
  return { point: { x: projX, y: projY }, distance };
}

/**
 * Snap a door/window being dragged onto the nearest wall of any room.
 * - centre is projected onto the wall and clamped so the opening (width w) fits the segment
 * - rotation follows the wall; of the two wall directions (θ, θ+180) the one closest to the
 *   current rotation is kept, so the swing side / outside face doesn't flip while sliding
 * @param {Array} rooms
 * @param {{x:number,y:number}} point - raw (unsnapped) drag position of the opening centre
 * @param {number} width - opening width (cm)
 * @param {number} currentRot - current rotation in degrees
 * @param {number} [maxDistance=40]
 * @returns {{x:number, z:number, rot:number, roomId:string, segmentIndex:number}|null}
 */
export function snapOpeningToWall(rooms, point, width, currentRot = 0, maxDistance = 40) {
  let best = null;
  let bestDist = maxDistance;
  for (const room of rooms || []) {
    const pts = room.points || [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const raw = ((point.x - a[0]) * dx + (point.y - a[1]) * dy) / (len * len);
      const dist = Math.hypot(point.x - (a[0] + raw * dx), point.y - (a[1] + raw * dy));
      if (raw < -0.05 || raw > 1.05 || dist >= bestDist) continue;
      const margin = Math.min(0.5, width / 2 / len);
      const t = Math.max(margin, Math.min(1 - margin, raw));
      bestDist = dist;
      best = { a, dx, dy, t, roomId: room.id, segmentIndex: i };
    }
  }
  if (!best) return null;

  const wallDeg = ((Math.atan2(best.dy, best.dx) * 180) / Math.PI + 360) % 360;
  const flipped = (wallDeg + 180) % 360;
  const angDist = (r) => Math.abs((((r - currentRot) % 360) + 540) % 360 - 180);
  const rot = Math.round(angDist(wallDeg) <= angDist(flipped) ? wallDeg : flipped) % 360;
  return {
    x: Math.round(best.a[0] + best.t * best.dx),
    z: Math.round(best.a[1] + best.t * best.dy),
    rot,
    roomId: best.roomId,
    segmentIndex: best.segmentIndex,
  };
}
