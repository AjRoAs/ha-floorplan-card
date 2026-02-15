/**
 * Hit-test utilities for select tool - detect clicks on doors, windows, entities, rooms
 */
import { pointInPolygon } from './geometry.js';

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
  const roomMap = new Map(rooms.map(r => [r.id, r]));
  const hitRadius = 12;
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    const room = roomMap.get(entity.room);
    if (!room) continue;
    const roomMinX = Math.min(...room.points.map(p => p[0]));
    const roomMinZ = Math.min(...room.points.map(p => p[1]));
    const absX = roomMinX + entity.x;
    const absY = roomMinZ + entity.z;
    const dist = Math.hypot(point.x - absX, point.y - absY);
    if (dist <= hitRadius) return { type: 'entity', index: i, id: entity.entity_id };
  }
  return null;
}

// En vista 2D puerta/ventana = abertura en muro (mismo grosor que la card)
const WALL_THICKNESS_2D = 15;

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

/** Find any element at point (order: entity, door, window, room) */
export function hitAny(config, point) {
  const hit = hitEntity(config.entities, config.rooms, point)
    || hitDoor(config.doors, point)
    || hitWindow(config.windows, point)
    || hitRoom(config.rooms, point);
  return hit;
}
