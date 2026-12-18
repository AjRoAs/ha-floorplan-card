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

/**
 * Keep doors/windows glued to their wall when room geometry changes (vertex/wall edits).
 * An opening is attached to the old wall segment its centre lies on (within `tolerance`) and
 * turns with it. If one wall end stayed put it keeps its distance to that end (dragging a corner
 * doesn't slide doors on the other wall); otherwise it keeps its relative position.
 * Rooms whose vertex count changed are skipped (segment indices no longer correspond).
 * @returns {Array|null} new openings array, or null when nothing moved
 */
export function reattachOpenings(oldRooms, newRooms, openings, tolerance = 15) {
  if (!openings?.length) return null;
  const newById = new Map((newRooms || []).map((r) => [r.id, r]));
  const changedWalls = [];
  for (const oldRoom of oldRooms || []) {
    const next = newById.get(oldRoom.id);
    const a = oldRoom.points || [];
    const b = next?.points || [];
    if (!next || a === b || a.length !== b.length) continue;
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      if (a[i][0] === b[i][0] && a[i][1] === b[i][1] && a[j][0] === b[j][0] && a[j][1] === b[j][1]) continue;
      changedWalls.push({ o1: a[i], o2: a[j], n1: b[i], n2: b[j] });
    }
  }
  if (!changedWalls.length) return null;

  let moved = false;
  const result = openings.map((op) => {
    const rad = ((op.rot ?? 0) * Math.PI) / 180;
    const off = typeof op.offset === 'number' ? op.offset : 0;
    const cx = op.x + Math.cos(rad) * off;
    const cz = op.z + Math.sin(rad) * off;
    for (const w of changedWalls) {
      const dx = w.o2[0] - w.o1[0];
      const dy = w.o2[1] - w.o1[1];
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      const t = ((cx - w.o1[0]) * dx + (cz - w.o1[1]) * dy) / len2;
      if (t < 0 || t > 1) continue;
      if (Math.hypot(cx - (w.o1[0] + t * dx), cz - (w.o1[1] + t * dy)) > tolerance) continue;

      const ndx = w.n2[0] - w.n1[0];
      const ndy = w.n2[1] - w.n1[1];
      const turn = ((Math.atan2(ndy, ndx) - Math.atan2(dy, dx)) * 180) / Math.PI;
      const rot = Math.round((((op.rot ?? 0) + turn) % 360 + 360) % 360);
      const nrad = (rot * Math.PI) / 180;
      const nlen = Math.hypot(ndx, ndy);
      const olen = Math.sqrt(len2);
      const same = (p, q) => p[0] === q[0] && p[1] === q[1];
      let s = t; // fraction along the new wall
      if (nlen > 0 && same(w.o1, w.n1)) s = (t * olen) / nlen;
      else if (nlen > 0 && same(w.o2, w.n2)) s = 1 - ((1 - t) * olen) / nlen;
      s = Math.max(0, Math.min(1, s));
      const nx = w.n1[0] + s * ndx;
      const nz = w.n1[1] + s * ndy;
      moved = true;
      return { ...op, x: Math.round(nx - Math.cos(nrad) * off), z: Math.round(nz - Math.sin(nrad) * off), rot };
    }
    return op;
  });
  return moved ? result : null;
}
