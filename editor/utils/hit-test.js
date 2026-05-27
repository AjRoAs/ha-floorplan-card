/**
 * Hit-test utilities for select tool - detect clicks on doors, windows, entities, rooms
 */
import { pointInPolygon } from './geometry.js';
import { WALL_THICKNESS_2D } from '../constants.js';

/** Check if point is inside a rotated rectangle (door/window) - simplified bounding box */
function pointInRotatedRect(px, py, cx, cy, w, h, rotDeg) {
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(-rad);
  const sin = Math.sin(-rad);
  const dx = px - cx;
  const dy = py - cy;
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;
  const hw = w / 2;
  const hh = h / 2;
  return localX >= -hw && localX <= hw && localY >= -hh && localY <= hh;
}

/** Find entity at point (entities are circles) */
export function hitEntity(entities, rooms, point) {
  const roomMap = new Map(rooms.map(r => {
    const xs = r.points.map(p => p[0]);
    const zs = r.points.map(p => p[1]);
    return [r.id, { _minX: Math.min(...xs), _minZ: Math.min(...zs) }];
  }));
  const hitRadius = 12;
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    const room = roomMap.get(entity.room);
    if (!room) continue;
    const absX = room._minX + entity.x;
    const absY = room._minZ + entity.z;
    const dist = Math.hypot(point.x - absX, point.y - absY);
    if (dist <= hitRadius) return { type: 'entity', index: i, id: entity.entity_id };
  }
  return null;
}


/** Find door at point (hit area = ancho × grosor muro, como dibujo 2D) */
export function hitDoor(doors, point) {
  for (let i = doors.length - 1; i >= 0; i--) {
    const d = doors[i];
    const w = d.w || 90;
    if (pointInRotatedRect(point.x, point.y, d.x, d.z, w, WALL_THICKNESS_2D, d.rot || 0)) {
      return { type: 'door', index: i };
    }
  }
  return null;
}

/** Find window at point (hit area = ancho × grosor muro, como dibujo 2D) */
export function hitWindow(windows, point) {
  for (let i = windows.length - 1; i >= 0; i--) {
    const win = windows[i];
    const w = win.w || 150;
    if (pointInRotatedRect(point.x, point.y, win.x, win.z, w, WALL_THICKNESS_2D, win.rot || 0)) {
      return { type: 'window', index: i };
    }
  }
  return null;
}

/** Find room containing point */
export function hitRoom(rooms, point) {
  for (const room of rooms) {
    if (pointInPolygon(point, room.points)) {
      return { type: 'room', id: room.id };
    }
  }
  return null;
}

/** Find aesthetic element at point */
export function hitAesthetic(aesthetics, rooms, point) {
  const roomMap = new Map(rooms.map(r => {
    const xs = r.points.map(p => p[0]);
    const zs = r.points.map(p => p[1]);
    return [r.id, { minX: Math.min(...xs), minZ: Math.min(...zs) }];
  }));
  for (let i = (aesthetics || []).length - 1; i >= 0; i--) {
    const a = aesthetics[i];
    const room = roomMap.get(a.room);
    if (!room) continue;
    const w = a.w || 100;
    const d = a.d || 100;
    const cx = room.minX + (a.x || 0) + w / 2;
    const cz = room.minZ + (a.z || 0) + d / 2;
    if (pointInRotatedRect(point.x, point.y, cx, cz, w, d, a.rot || 0)) {
      return { type: 'aesthetic', id: a.id };
    }
  }
  return null;
}

/** Find any element at point (order: aesthetic, entity, door, window, room) */
export function hitAny(config, point) {
  const hit = hitAesthetic(config.aesthetics, config.rooms, point)
    || hitEntity(config.entities, config.rooms, point)
    || hitDoor(config.doors, point)
    || hitWindow(config.windows, point)
    || hitRoom(config.rooms, point);
  return hit;
}

// ─── Area-based hit tests for element selection (marquee) ─────────────────

function rectIntersectsRect(a, b) {
  return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
}

function rectCorners(rect) {
  return [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h }
  ];
}

function rotatedRectAabb(cx, cy, w, h, rotDeg) {
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = w / 2;
  const hh = h / 2;
  const corners = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh }
  ].map(p => ({
    x: cx + p.x * cos - p.y * sin,
    y: cy + p.x * sin + p.y * cos
  }));
  const xs = corners.map(p => p.x);
  const ys = corners.map(p => p.y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys)
  };
}

/** Check if two line segments (ax,ay)-(bx,by) and (cx,cy)-(dx,dy) intersect */
function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const det = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (Math.abs(det) < 1e-10) return false; // parallel / collinear
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / det;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/** Check if any edge of a polygon intersects any edge of an axis-aligned rect */
function polygonEdgesIntersectRect(points, rect) {
  const { x, y, w, h } = rect;
  const rectEdges = [
    [x,     y,     x + w, y    ],  // top
    [x + w, y,     x + w, y + h],  // right
    [x + w, y + h, x,     y + h],  // bottom
    [x,     y + h, x,     y    ],  // left
  ];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    for (const [cx, cy, dx, dy] of rectEdges) {
      if (segmentsIntersect(a[0], a[1], b[0], b[1], cx, cy, dx, dy)) return true;
    }
  }
  return false;
}

function circleIntersectsRect(cx, cy, r, rect) {
  const rx2 = rect.x + rect.w;
  const ry2 = rect.y + rect.h;
  const closestX = Math.max(rect.x, Math.min(cx, rx2));
  const closestY = Math.max(rect.y, Math.min(cy, ry2));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return (dx * dx + dy * dy) <= r * r;
}

export function hitEntitiesInRect(entities, rooms, rect) {
  const results = [];
  const roomMap = new Map(rooms.map(r => {
    const xs = r.points.map(p => p[0]);
    const zs = r.points.map(p => p[1]);
    return [r.id, { _minX: Math.min(...xs), _minZ: Math.min(...zs) }];
  }));
  const hitRadius = 12;
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    const room = roomMap.get(entity.room);
    if (!room) continue;
    const absX = room._minX + entity.x;
    const absY = room._minZ + entity.z;
    if (circleIntersectsRect(absX, absY, hitRadius, rect)) {
      results.push({ type: 'entity', index: i, id: entity.entity_id });
    }
  }
  return results;
}

export function hitDoorsInRect(doors, rect) {
  const results = [];
  for (let i = doors.length - 1; i >= 0; i--) {
    const d = doors[i];
    const w = d.w || 90;
    const rot = d.rot ?? 0;
    const aabb = rotatedRectAabb(d.x, d.z, w, WALL_THICKNESS_2D, rot);
    if (rectIntersectsRect(aabb, rect)) {
      results.push({ type: 'door', index: i });
    }
  }
  return results;
}

export function hitWindowsInRect(windows, rect) {
  const results = [];
  for (let i = windows.length - 1; i >= 0; i--) {
    const w = windows[i];
    const ww = w.w || 150;
    const rot = w.rot ?? 0;
    const aabb = rotatedRectAabb(w.x, w.z, ww, WALL_THICKNESS_2D, rot);
    if (rectIntersectsRect(aabb, rect)) {
      results.push({ type: 'window', index: i });
    }
  }
  return results;
}

export function hitRoomsInRect(rooms, rect) {
  const results = [];
  const corners = rectCorners(rect);
  for (let i = rooms.length - 1; i >= 0; i--) {
    const room = rooms[i];
    const xs = room.points.map(p => p[0]);
    const ys = room.points.map(p => p[1]);
    const roomAabb = {
      x: Math.min(...xs),
      y: Math.min(...ys),
      w: Math.max(...xs) - Math.min(...xs),
      h: Math.max(...ys) - Math.min(...ys)
    };
    if (!rectIntersectsRect(roomAabb, rect)) continue;
    const anyVertexInside = room.points.some(p =>
      p[0] >= rect.x && p[0] <= rect.x + rect.w && p[1] >= rect.y && p[1] <= rect.y + rect.h
    );
    const anyCornerInside = corners.some(c => pointInPolygon(c, room.points));
    // Also catch the case where a room wall crosses the rect boundary but neither
    // a room vertex nor a rect corner is inside the other shape.
    const anyEdgeCrosses = !anyVertexInside && !anyCornerInside && polygonEdgesIntersectRect(room.points, rect);
    if (anyVertexInside || anyCornerInside || anyEdgeCrosses) {
      results.push({ type: 'room', id: room.id });
    }
  }
  return results;
}

export function hitAestheticsInRect(aesthetics, rooms, rect) {
  const results = [];
  const roomMap = new Map(rooms.map(r => {
    const xs = r.points.map(p => p[0]);
    const zs = r.points.map(p => p[1]);
    return [r.id, { minX: Math.min(...xs), minZ: Math.min(...zs) }];
  }));
  for (let i = (aesthetics || []).length - 1; i >= 0; i--) {
    const a = aesthetics[i];
    const room = roomMap.get(a.room);
    if (!room) continue;
    const w = a.w || 100;
    const d = a.d || 100;
    const cx = room.minX + (a.x || 0) + w / 2;
    const cz = room.minZ + (a.z || 0) + d / 2;
    const aabb = rotatedRectAabb(cx, cz, w, d, a.rot || 0);
    if (rectIntersectsRect(aabb, rect)) {
      results.push({ type: 'aesthetic', id: a.id });
    }
  }
  return results;
}

/** Find any element inside a rectangle (order: aesthetic, entity, door, window, room) */
export function hitAnyInRect(config, rect) {
  const aesthetics = hitAestheticsInRect(config.aesthetics, config.rooms, rect);
  if (aesthetics.length > 0) return aesthetics[0];
  const entities = hitEntitiesInRect(config.entities, config.rooms, rect);
  if (entities.length > 0) return entities[0];
  const doors = hitDoorsInRect(config.doors, rect);
  if (doors.length > 0) return doors[0];
  const windows = hitWindowsInRect(config.windows, rect);
  if (windows.length > 0) return windows[0];
  const rooms = hitRoomsInRect(config.rooms, rect);
  if (rooms.length > 0) return rooms[0];
  return null;
}

// ─── Area-based hit tests for multi-selection ───────────────────────────────

/**
 * Find all vertices inside a rectangle.
 * @param {Array} rooms - config.rooms
 * @param {{ x: number, y: number, w: number, h: number }} rect - selection rectangle (x,y = top-left)
 * @returns {Array<{ kind: 'vertex', roomId: string, index: number }>}
 */
export function hitVerticesInRect(rooms, rect) {
  const results = [];
  const rx2 = rect.x + rect.w;
  const ry2 = rect.y + rect.h;
  for (const room of rooms) {
    for (let i = 0; i < room.points.length; i++) {
      const [px, py] = room.points[i];
      if (px >= rect.x && px <= rx2 && py >= rect.y && py <= ry2) {
        results.push({ kind: 'vertex', roomId: room.id, index: i });
      }
    }
  }
  return results;
}

/**
 * Find all wall midpoints inside a rectangle.
 * @param {Array} rooms - config.rooms
 * @param {{ x: number, y: number, w: number, h: number }} rect - selection rectangle
 * @returns {Array<{ kind: 'wall', roomId: string, index: number }>}
 */
export function hitWallsInRect(rooms, rect) {
  const results = [];
  const rx2 = rect.x + rect.w;
  const ry2 = rect.y + rect.h;
  for (const room of rooms) {
    for (let i = 0; i < room.points.length; i++) {
      const a = room.points[i];
      const b = room.points[(i + 1) % room.points.length];
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      if (mx >= rect.x && mx <= rx2 && my >= rect.y && my <= ry2) {
        results.push({ kind: 'wall', roomId: room.id, index: i });
      }
    }
  }
  return results;
}
