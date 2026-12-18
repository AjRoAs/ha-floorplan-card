/**
 * Convert Konva stage pointer position (screen px) to canvas content coordinates (cm).
 * Accounts for stage pan position and zoom scale.
 *
 * @param {import('konva').Stage} stage
 * @param {{ x: number, y: number } | null} [pointerPos]
 * @returns {{ x: number, y: number } | null}
 */
export function stageToContent(stage, pointerPos = null) {
  if (!stage) return null;
  const pos = pointerPos || stage.getPointerPosition();
  if (!pos) return null;
  const scaleX = stage.scaleX?.() || 1;
  const scaleY = stage.scaleY?.() || 1;
  return {
    x: (pos.x - (stage.x?.() || 0)) / scaleX,
    y: (pos.y - (stage.y?.() || 0)) / scaleY,
  };
}

/**
 * Build a Map of roomId → { minX, minZ, maxX, maxZ } safely (skips empty polygons).
 * @param {Array} rooms
 * @returns {Map<string, { minX: number, minZ: number, maxX: number, maxZ: number }>}
 */
export function buildRoomBoundsMap(rooms = []) {
  const map = new Map();
  for (const r of rooms) {
    if (!r?.points?.length) continue;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const p of r.points) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minZ) minZ = p[1];
      if (p[1] > maxZ) maxZ = p[1];
    }
    if (Number.isFinite(minX)) {
      map.set(r.id, { minX, minZ, maxX, maxZ });
    }
  }
  return map;
}

/**
 * Recalculate room.open_walls indices after inserting or deleting a vertex.
 * @param {number[]} openWalls
 * @param {'insert' | 'delete'} action
 * @param {number} index - vertex index (for 'insert': new vertex inserted at `index`, splitting wall `index - 1`)
 * @returns {number[]}
 */
export function recalculateOpenWalls(openWalls = [], action, index) {
  if (!Array.isArray(openWalls) || openWalls.length === 0) return [];
  const next = new Set();
  if (action === 'insert') {
    const splitEdge = index - 1;
    for (const w of openWalls) {
      if (w < splitEdge) {
        next.add(w);
      } else if (w === splitEdge) {
        // Keep both halves of the split open wall open
        next.add(w);
        next.add(w + 1);
      } else {
        next.add(w + 1);
      }
    }
  } else if (action === 'delete') {
    for (const w of openWalls) {
      if (w === index) continue;
      next.add(w > index ? w - 1 : w);
    }
  }
  return Array.from(next).sort((a, b) => a - b);
}

/**
 * Calculate polygon area in square meters (from cm coordinates).
 * @param {Array<[number, number]>} points
 * @param {number} [scaleFactor=1]
 * @returns {number}
 */
export function polygonAreaM2(points, scaleFactor = 1) {
  if (!points || points.length < 3) return 0;
  let area2 = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    area2 += points[j][0] * points[i][1] - points[i][0] * points[j][1];
  }
  return (Math.abs(area2) * 0.5 * scaleFactor * scaleFactor) / 10000;
}

/**
 * Check if a point is inside a polygon using ray casting
 */
export function pointInPolygon(point, polygon) {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], yi = polygon[i][1];
    const xj = polygon[j][0], yj = polygon[j][1];

    const intersect = ((yi > point.y) !== (yj > point.y)) &&
      (point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi);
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
 * @param {Object|Array} point - {x, y} or [x, y]
 * @param {Array} segStart - [x, y]
 * @param {Array} segEnd - [x, y]
 * @returns {Object} - {point: {x, y}, distance, t}
 */
export function projectPointToLine(point, segStart, segEnd) {
  const px = Array.isArray(point) ? point[0] : point.x;
  const py = Array.isArray(point) ? point[1] : point.y;
  const dx = segEnd[0] - segStart[0];
  const dy = segEnd[1] - segStart[1];
  const len2 = dx * dx + dy * dy;

  if (len2 === 0) {
    const dist = Math.hypot(px - segStart[0], py - segStart[1]);
    return { point: { x: segStart[0], y: segStart[1] }, distance: dist, t: 0 };
  }

  const t = ((px - segStart[0]) * dx + (py - segStart[1]) * dy) / len2;

  const projX = segStart[0] + t * dx;
  const projY = segStart[1] + t * dy;
  const distance = Math.hypot(px - projX, py - projY);

  return { point: { x: projX, y: projY }, distance, t };
}

/**
 * Project a point onto a finite line segment (clamps t to [0, 1]).
 */
export function projectPointToSegment(point, segStart, segEnd) {
  const px = Array.isArray(point) ? point[0] : point.x;
  const py = Array.isArray(point) ? point[1] : point.y;
  const dx = segEnd[0] - segStart[0];
  const dy = segEnd[1] - segStart[1];
  const len2 = dx * dx + dy * dy;

  if (len2 === 0) {
    const dist = Math.hypot(px - segStart[0], py - segStart[1]);
    return { point: { x: segStart[0], y: segStart[1] }, distance: dist, t: 0 };
  }

  const rawT = ((px - segStart[0]) * dx + (py - segStart[1]) * dy) / len2;
  const t = Math.max(0, Math.min(1, rawT));
  const projX = segStart[0] + t * dx;
  const projY = segStart[1] + t * dy;
  const distance = Math.hypot(px - projX, py - projY);

  return { point: { x: projX, y: projY }, distance, t };
}

/**
 * Check if a point lies on any edge or vertex of a polygon within tolerance (cm).
 * Used so connecting a new wall to an existing room's wall/corner is never treated as "inside".
 */
export function isPointOnPolygonEdge(point, polygon, tolerance = 2.5) {
  if (!polygon || polygon.length < 2) return false;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (projectPointToSegment(point, a, b).distance <= tolerance) return true;
  }
  return false;
}

/**
 * Build 4 clean integer corner points for a rectangle between (x1,y1) and (x2,y2).
 */
export function buildRectPoints(x1, y1, x2, y2) {
  const minX = Math.round(Math.min(x1, x2));
  const maxX = Math.round(Math.max(x1, x2));
  const minY = Math.round(Math.min(y1, y2));
  const maxY = Math.round(Math.max(y1, y2));
  return [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]];
}

/**
 * Build smooth polygon vertices approximating a circle centered at (cx, cy) with radius r.
 */
export function buildCirclePoints(cx, cy, r, segments = 28) {
  return buildEllipsePoints(cx, cy, r, r, segments);
}

/**
 * Build smooth polygon vertices approximating an ellipse centered at (cx, cy) with radii (rx, ry).
 */
export function buildEllipsePoints(cx, cy, rx, ry, segments = 32) {
  const pts = [];
  const count = Math.max(8, segments);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    pts.push([
      Math.round(cx + Math.cos(angle) * rx),
      Math.round(cy + Math.sin(angle) * ry),
    ]);
  }
  return pts;
}

/**
 * Check if two line segments are colinear (on the same infinite line)
 */
export function areSegmentsColinear(seg1Start, seg1End, seg2Start, seg2End, tolerance = 0.1) {
  const p1 = Array.isArray(seg2Start) ? { x: seg2Start[0], y: seg2Start[1] } : seg2Start;
  const p2 = Array.isArray(seg2End) ? { x: seg2End[0], y: seg2End[1] } : seg2End;
  const proj1 = projectPointToLine(p1, seg1Start, seg1End);
  const proj2 = projectPointToLine(p2, seg1Start, seg1End);
  return proj1.distance <= tolerance && proj2.distance <= tolerance;
}

/**
 * Find shared edge points between two segments
 */
export function findSharedEdgePoints(seg1Start, seg1End, seg2Start, seg2End, tolerance = 1) {
  const shared = [];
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
        if (!shared.some((p) => Math.hypot(p[0] - merged[0], p[1] - merged[1]) <= tolerance)) {
          shared.push(merged);
        }
      }
    }
  }

  return shared;
}

/**
 * Check if point is on a line segment (between segment endpoints)
 */
export function isPointOnSegment(point, segStart, segEnd, tolerance = 1) {
  const proj = projectPointToLine(point, segStart, segEnd);
  if (proj.distance > tolerance) return false;
  return proj.t >= -0.01 && proj.t <= 1.01;
}

/**
 * Free distance from each side of an axis-aligned box to the nearest wall of a polygon,
 * measured along the box's mid-lines (what an "edge-to-wall" dimension shows while dragging).
 * @param {{minX:number,maxX:number,minY:number,maxY:number}} box
 * @param {Array<[number,number]>} polygon
 * @returns {{left?:Object,right?:Object,up?:Object,down?:Object}} each `{from:[x,y], to:[x,y], dist}`
 */
export function wallClearances(box, polygon) {
  const out = {};
  if (!polygon || polygon.length < 3) return out;
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  // dir: 'h' casts along x at y=cy, 'v' along y at x=cx; sign picks the side
  const cast = (axis, origin, line, sign) => {
    let best = null;
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i];
      const b = polygon[(i + 1) % polygon.length];
      const [a0, a1, b0, b1] = axis === 'h' ? [a[0], a[1], b[0], b[1]] : [a[1], a[0], b[1], b[0]];
      if (a1 === b1 || line < Math.min(a1, b1) || line > Math.max(a1, b1)) continue;
      const hit = a0 + ((line - a1) * (b0 - a0)) / (b1 - a1);
      const d = (hit - origin) * sign;
      if (d >= -0.5 && (best === null || d < best)) best = d;
    }
    return best === null ? null : Math.max(0, best);
  };
  const sides = [
    ['left', 'h', box.minX, cy, -1],
    ['right', 'h', box.maxX, cy, 1],
    ['up', 'v', box.minY, cx, -1],
    ['down', 'v', box.maxY, cx, 1],
  ];
  for (const [name, axis, origin, line, sign] of sides) {
    const dist = cast(axis, origin, line, sign);
    if (dist === null) continue;
    const end = origin + dist * sign;
    out[name] = axis === 'h'
      ? { from: [origin, line], to: [end, line], dist }
      : { from: [line, origin], to: [line, end], dist };
  }
  return out;
}
