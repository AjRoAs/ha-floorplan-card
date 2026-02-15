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
