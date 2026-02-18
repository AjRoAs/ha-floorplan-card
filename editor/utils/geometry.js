/**
 * Check if a point is inside a polygon using ray casting
 */
export function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], yi = polygon[i][1];
    const xj = polygon[j][0], yj = polygon[j][1];
    
    const intersect = ((yi > point.y) !== (yj > point.y)) &&
      (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Find which room contains a point
 */
export function findContainingRoom(rooms, point) {
  for (const room of rooms) {
    if (pointInPolygon(point, room.points)) {
      return room;
    }
  }
  return null;
}

/**
 * Project a point onto a line segment (returns point on the infinite line)
 * @param {Object} point - {x, y}
 * @param {Array} segStart - [x, y]
 * @param {Array} segEnd - [x, y]
 * @returns {Object} - {point: {x, y}, distance, t}
 */
export function projectPointToLine(point, segStart, segEnd) {
  const dx = segEnd[0] - segStart[0];
  const dy = segEnd[1] - segStart[1];
  const len2 = dx * dx + dy * dy;
  
  if (len2 === 0) {
    // Degenerate segment (start == end)
    const dist = Math.hypot(point.x - segStart[0], point.y - segStart[1]);
    return { point: { x: segStart[0], y: segStart[1] }, distance: dist, t: 0 };
  }
  
  // t can be < 0 or > 1 (projection on infinite line, not just segment)
  let t = ((point.x - segStart[0]) * dx + (point.y - segStart[1]) * dy) / len2;
  
  const projX = segStart[0] + t * dx;
  const projY = segStart[1] + t * dy;
  const distance = Math.hypot(point.x - projX, point.y - projY);
  
  return { point: { x: projX, y: projY }, distance, t };
}

/**
 * Check if two line segments are colinear (on the same infinite line)
 * @param {Array} seg1Start - [x, y]
 * @param {Array} seg1End - [x, y]
 * @param {Array} seg2Start - [x, y]
 * @param {Array} seg2End - [x, y]
 * @param {number} tolerance - distance tolerance (default 0.1)
 * @returns {boolean}
 */
export function areSegmentsColinear(seg1Start, seg1End, seg2Start, seg2End, tolerance = 0.1) {
  const proj1 = projectPointToLine(seg2Start, seg1Start, seg1End);
  const proj2 = projectPointToLine(seg2End, seg1Start, seg1End);
  return proj1.distance <= tolerance && proj2.distance <= tolerance;
}

/**
 * Find shared edge points between two segments
 * @param {Array} seg1Start - [x, y]
 * @param {Array} seg1End - [x, y]
 * @param {Array} seg2Start - [x, y]
 * @param {Array} seg2End - [x, y]
 * @param {number} tolerance - match tolerance (default 1)
 * @returns {Array} - shared points
 */
export function findSharedEdgePoints(seg1Start, seg1End, seg2Start, seg2End, tolerance = 1) {
  const shared = [];
  
  // Check all combinations
  const points = [
    { point: seg1Start, label: 'seg1Start' },
    { point: seg1End, label: 'seg1End' },
    { point: seg2Start, label: 'seg2Start' },
    { point: seg2End, label: 'seg2End' }
  ];
  
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const dist = Math.hypot(
        points[i].point[0] - points[j].point[0],
        points[i].point[1] - points[j].point[1]
      );
      if (dist <= tolerance) {
        const merged = [
          (points[i].point[0] + points[j].point[0]) / 2,
          (points[i].point[1] + points[j].point[1]) / 2
        ];
        // Avoid duplicates
        if (!shared.some(p => Math.hypot(p[0] - merged[0], p[1] - merged[1]) <= tolerance)) {
          shared.push(merged);
        }
      }
    }
  }
  
  return shared;
}

/**
 * Check if point is on a line segment (between segment endpoints)
 * @param {Object} point - {x, y}
 * @param {Array} segStart - [x, y]
 * @param {Array} segEnd - [x, y]
 * @param {number} tolerance - distance tolerance
 * @returns {boolean}
 */
export function isPointOnSegment(point, segStart, segEnd, tolerance = 1) {
  const proj = projectPointToLine(point, segStart, segEnd);
  if (proj.distance > tolerance) return false;
  
  // Check if t is within [0, 1] (on segment, not just on line)
  return proj.t >= -0.01 && proj.t <= 1.01;
}
