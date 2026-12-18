/**
 * Hit-test utilities for select tool - detect clicks on doors, windows, entities, rooms, aesthetics
 */
import { pointInPolygon, buildRoomBoundsMap } from './geometry.js';
import { WALL_THICKNESS_2D, DOOR_WIDTH, WINDOW_WIDTH } from '../constants.js';

/** Check if point is inside a rotated rectangle (door/window) */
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

/** Find entity at point (supports room-relative and exterior room:null entities) */
export function hitEntity(entities, rooms, point, zoom = 1) {
  const roomMap = buildRoomBoundsMap(rooms);
  const hitRadius = Math.max(12, 12 / Math.max(zoom, 0.2));
  for (let i = (entities || []).length - 1; i >= 0; i--) {
    const entity = entities[i];
    let absX, absY;
    if (entity.room) {
      const room = roomMap.get(entity.room);
      if (!room) continue;
      absX = room.minX + (entity.x || 0);
      absY = room.minZ + (entity.z || 0);
    } else if (typeof entity.x === 'number' && typeof entity.z === 'number') {
      absX = entity.x;
      absY = entity.z;
    } else {
      continue;
    }
    const dist = Math.hypot(point.x - absX, point.y - absY);
    if (dist <= hitRadius) return { type: 'entity', index: i, id: entity.entity_id };
  }
  return null;
}

/** Find door at point */
export function hitDoor(doors, point, zoom = 1) {
  const hitH = Math.max(WALL_THICKNESS_2D, WALL_THICKNESS_2D / Math.max(zoom, 0.25));
  for (let i = (doors || []).length - 1; i >= 0; i--) {
    const d = doors[i];
    const w = d.w || DOOR_WIDTH;
    if (pointInRotatedRect(point.x, point.y, d.x, d.z, w, hitH, d.rot || 0)) {
      return { type: 'door', index: i };
    }
  }
  return null;
}

/** Find window at point */
export function hitWindow(windows, point, zoom = 1) {
  const hitH = Math.max(WALL_THICKNESS_2D, WALL_THICKNESS_2D / Math.max(zoom, 0.25));
  for (let i = (windows || []).length - 1; i >= 0; i--) {
    const win = windows[i];
    const w = win.w || WINDOW_WIDTH;
    if (pointInRotatedRect(point.x, point.y, win.x, win.z, w, hitH, win.rot || 0)) {
      return { type: 'window', index: i };
    }
  }
  return null;
}

/** Find room containing point */
export function hitRoom(rooms, point) {
  for (const room of rooms || []) {
    if (pointInPolygon(point, room.points)) {
      return { type: 'room', id: room.id };
    }
  }
  return null;
}

/** Find aesthetic element at point */
export function hitAesthetic(aesthetics, rooms, point) {
  const roomMap = buildRoomBoundsMap(rooms);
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

/**
 * Find any element at point (order: aesthetic, entity, door, window, room).
 * Optional `opts` filters out hidden/locked layers so they never block elements underneath.
 */
export function hitAny(config, point, opts = {}) {
  const visible = opts.visible || {};
  const locked = opts.locked || {};
  const zoom = opts.zoom || 1;
  const canHit = (layer) => visible[layer] !== false && !locked[layer];

  if (canHit('aesthetics')) {
    const h = hitAesthetic(config.aesthetics, config.rooms, point);
    if (h) return h;
  }
  if (canHit('entities')) {
    const h = hitEntity(config.entities, config.rooms, point, zoom);
    if (h) return h;
  }
  if (canHit('openings')) {
    const hd = hitDoor(config.doors, point, zoom);
    if (hd) return hd;
    const hw = hitWindow(config.windows, point, zoom);
    if (hw) return hw;
  }
  if (canHit('structure')) {
    const hr = hitRoom(config.rooms, point);
    if (hr) return hr;
  }
  return null;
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
    { x: rect.x, y: rect.y + rect.h },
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
    { x: -hw, y: hh },
  ].map((p) => ({
    x: cx + p.x * cos - p.y * sin,
    y: cy + p.x * sin + p.y * cos,
  }));
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const det = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (Math.abs(det) < 1e-10) return false;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / det;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

function polygonEdgesIntersectRect(points, rect) {
  const { x, y, w, h } = rect;
  const rectEdges = [
    [x, y, x + w, y],
    [x + w, y, x + w, y + h],
    [x + w, y + h, x, y + h],
    [x, y + h, x, y],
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
  return dx * dx + dy * dy <= r * r;
}

export function hitEntitiesInRect(entities, rooms, rect) {
  const results = [];
  const roomMap = buildRoomBoundsMap(rooms);
  const hitRadius = 12;
  for (let i = (entities || []).length - 1; i >= 0; i--) {
    const entity = entities[i];
    let absX, absY;
    if (entity.room) {
      const room = roomMap.get(entity.room);
      if (!room) continue;
      absX = room.minX + (entity.x || 0);
      absY = room.minZ + (entity.z || 0);
    } else if (typeof entity.x === 'number' && typeof entity.z === 'number') {
      absX = entity.x;
      absY = entity.z;
    } else {
      continue;
    }
    if (circleIntersectsRect(absX, absY, hitRadius, rect)) {
      results.push({ type: 'entity', index: i, id: entity.entity_id });
    }
  }
  return results;
}

export function hitDoorsInRect(doors, rect) {
  const results = [];
  for (let i = (doors || []).length - 1; i >= 0; i--) {
    const d = doors[i];
    const w = d.w || DOOR_WIDTH;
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
  for (let i = (windows || []).length - 1; i >= 0; i--) {
    const w = windows[i];
    const ww = w.w || WINDOW_WIDTH;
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
  for (let i = (rooms || []).length - 1; i >= 0; i--) {
    const room = rooms[i];
    if (!room.points?.length) continue;
    const xs = room.points.map((p) => p[0]);
    const ys = room.points.map((p) => p[1]);
    const roomAabb = {
      x: Math.min(...xs),
      y: Math.min(...ys),
      w: Math.max(...xs) - Math.min(...xs),
      h: Math.max(...ys) - Math.min(...ys),
    };
    if (!rectIntersectsRect(roomAabb, rect)) continue;
    const anyVertexInside = room.points.some(
      (p) => p[0] >= rect.x && p[0] <= rect.x + rect.w && p[1] >= rect.y && p[1] <= rect.y + rect.h
    );
    const anyCornerInside = corners.some((c) => pointInPolygon(c, room.points));
    const anyEdgeCrosses = !anyVertexInside && !anyCornerInside && polygonEdgesIntersectRect(room.points, rect);
    if (anyVertexInside || anyCornerInside || anyEdgeCrosses) {
      results.push({ type: 'room', id: room.id });
    }
  }
  return results;
}

export function hitAestheticsInRect(aesthetics, rooms, rect) {
  const results = [];
  const roomMap = buildRoomBoundsMap(rooms);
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

export function hitVerticesInRect(rooms, rect) {
  const results = [];
  const rx2 = rect.x + rect.w;
  const ry2 = rect.y + rect.h;
  for (const room of rooms || []) {
    for (let i = 0; i < (room.points || []).length; i++) {
      const [px, py] = room.points[i];
      if (px >= rect.x && px <= rx2 && py >= rect.y && py <= ry2) {
        results.push({ kind: 'vertex', roomId: room.id, index: i });
      }
    }
  }
  return results;
}

export function hitWallsInRect(rooms, rect) {
  const results = [];
  const rx2 = rect.x + rect.w;
  const ry2 = rect.y + rect.h;
  for (const room of rooms || []) {
    const pts = room.points || [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      if (mx >= rect.x && mx <= rx2 && my >= rect.y && my <= ry2) {
        results.push({ kind: 'wall', roomId: room.id, index: i });
      }
    }
  }
  return results;
}
