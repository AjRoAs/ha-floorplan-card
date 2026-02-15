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
