import * as yaml from 'js-yaml';
import { FLOOR_DEFAULTS, WINDOW_ELEVATION } from '../constants.js';

function scale(n, sf) {
  if (sf == null || sf === 1) return n;
  return typeof n === 'number' ? Math.round(n * sf * 100) / 100 : n;
}

/** Editor-only metadata (`locked`, `group`); the card ignores both. */
function meta(o) {
  return { ...(o.locked ? { locked: true } : {}), ...(o.group ? { group: o.group } : {}) };
}

function serializeRooms(rooms, sf = 1) {
  if (!rooms?.length) return undefined;
  return rooms.map(room => ({
    ...room._extra,
    id: room.id,
    ...(room.name ? { name: room.name } : {}),
    ...(room.color ? { color: room.color } : {}),
    ...(room.floor_material && room.floor_material !== 'default' ? { floor_material: room.floor_material } : {}),
    points: room.points?.map(pt => [scale(pt[0], sf), scale(pt[1], sf)]),
    ...(room.open_walls?.length > 0 ? { open_walls: room.open_walls } : {}),
    ...(Array.isArray(room.walls) ? { walls: room.walls } : {}),
    ...(room.center ? { center: { x: scale(room.center.x, sf), z: scale(room.center.z, sf) } } : {}),
    ...(typeof room.height === 'number' ? { height: scale(room.height, sf) } : {}),
    ...(room.area_id ? { area_id: room.area_id } : {}),
    ...meta(room)
  }));
}

function serializeDoors(doors, sf = 1) {
  if (!doors?.length) return undefined;
  return doors.map(door => ({
    ...door._extra,
    x: scale(door.x, sf),
    z: scale(door.z, sf),
    w: scale(door.w, sf),
    h: scale(door.h, sf),
    rot: door.rot,
    ...(door.swing && door.swing !== 'in' ? { swing: door.swing } : {}),
    ...(door.door_type && door.door_type !== 'single' ? { door_type: door.door_type } : {}),
    ...(door.offset != null ? { offset: scale(door.offset, sf) } : {}),
    ...(door.entities?.length > 0 ? { entities: door.entities } : {}),
    ...meta(door)
  }));
}

function serializeWindows(windows, sf = 1) {
  if (!windows?.length) return undefined;
  return windows.map(w => ({
    ...w._extra,
    x: scale(w.x, sf),
    z: scale(w.z, sf),
    w: scale(w.w, sf),
    h: scale(w.h, sf),
    rot: w.rot,
    y: scale(w.y ?? WINDOW_ELEVATION, sf),
    ...(w.window_type && w.window_type !== 'standard' ? { window_type: w.window_type } : {}),
    ...(w.width_percent != null ? { width_percent: w.width_percent } : {}),
    ...(w.height_percent != null ? { height_percent: w.height_percent } : {}),
    ...(w.entities?.length > 0 ? { entities: w.entities } : {}),
    ...meta(w)
  }));
}

function serializeAesthetics(aesthetics, sf = 1) {
  if (!aesthetics?.length) return undefined;
  return aesthetics.map(a => {
    const out = {
      ...a._extra,
      id: a.id,
      type: a.type,
      room: a.room,
      x: scale(a.x, sf),
      z: scale(a.z, sf),
      w: scale(a.w, sf),
      d: scale(a.d, sf),
    };
    if (typeof a.h3d === 'number') out.h3d = scale(a.h3d, sf);
    if (a.name) out.name = a.name;
    if (a.rot) out.rot = a.rot;
    if (a.color) out.color = a.color;
    if (a.entity_id) out.entity_id = a.entity_id;
    return { ...out, ...meta(a) };
  });
}

function serializeEntities(entities, sf = 1) {
  if (!entities?.length) return undefined;
  return entities.map(entity => {
    const result = {
      ...entity._extra,
      entity_id: entity.entity_id,
      room: entity.room,
      type: entity.type,
      x: scale(entity.x, sf),
      z: scale(entity.z, sf)
    };
    if (entity.height_offset != null) result.height_offset = entity.height_offset;
    if (entity.type === 'light' && entity.light_type) result.light_type = entity.light_type;
    if (entity.fov) result.fov = entity.fov;
    if (entity.target_offset) result.target_offset = entity.target_offset;
    if (entity.fov_range) result.fov_range = entity.fov_range;
    if (entity.icon) result.icon = entity.icon;
    if (entity.name_override) result.name_override = entity.name_override;
    if (entity.rot != null) result.rot = entity.rot;
    if (entity.length != null) result.length = entity.length;
    if (entity.angle != null) result.angle = entity.angle;
    return { ...result, ...meta(entity) };
  });
}

/**
 * Build the floorplan section (architectural data only: rooms, doors, windows).
 * Used by both configToYaml and configToFloorplanYaml.
 * @returns {Object} plain object ready for yaml.dump (no type/title/entities)
 */
function buildFloorplanSection(config, sf) {
  // A single explicit floor keeps its wrapper (name/elevation/height)
  if (config.floors?.length > 0) {
    return {
      floors: config.floors.map(floor => {
        const f = { ...floor._extra, id: floor.id, name: floor.name };
        if (floor.elevation != null && floor.elevation !== 0) f.elevation = scale(floor.elevation, sf);
        if (floor.height != null && floor.height !== FLOOR_DEFAULTS.FLOOR_HEIGHT) f.height = scale(floor.height, sf);
        const rooms = serializeRooms(floor.rooms, sf);
        const doors = serializeDoors(floor.doors, sf);
        const windows = serializeWindows(floor.windows, sf);
        const aesthetics = serializeAesthetics(floor.aesthetics, sf);
        if (rooms) f.rooms = rooms;
        if (doors) f.doors = doors;
        if (windows) f.windows = windows;
        if (aesthetics) f.aesthetics = aesthetics;
        return f;
      })
    };
  }

  const out = {};
  const rooms = serializeRooms(config.rooms, sf);
  const doors = serializeDoors(config.doors, sf);
  const windows = serializeWindows(config.windows, sf);
  const aesthetics = serializeAesthetics(config.aesthetics, sf);
  if (rooms) out.rooms = rooms;
  if (doors) out.doors = doors;
  if (windows) out.windows = windows;
  if (aesthetics) out.aesthetics = aesthetics;
  return out;
}

/**
 * Convert editor config to standalone floorplan YAML (architectural data only).
 * Output is meant to be saved to /local/floorplan/mi_casa.yaml.
 * No type, title, or entities — pure geometry.
 */
export function configToFloorplanYaml(config) {
  const sf = config.scale_factor ?? 1;
  const fp = buildFloorplanSection(config, sf);
  return yaml.dump(fp, { lineWidth: -1, noRefs: true, sortKeys: false });
}

/**
 * Convert editor config to full card YAML for Home Assistant.
 * Architectural data is nested under `floorplan:` key.
 * Entities stay at card level.
 */
export function configToYaml(config) {
  return yaml.dump(configToCardObject(config), { lineWidth: -1, noRefs: true, sortKeys: false });
}

/**
 * Build the card config object (what Lovelace stores) from the editor config.
 * Values are converted to centimetres using scale_factor.
 */
export function configToCardObject(config) {
  const sf = config.scale_factor ?? 1;

  const output = {
    type: 'custom:floorplan-card',
    title: config.title || '',
    north_offset: config.north_offset || 0,
  };
  if (config.default_view) output.default_view = config.default_view;

  // ── floorplan: block (rooms, doors, windows) ──
  const fp = buildFloorplanSection(config, sf);
  if (Object.keys(fp).length > 0) output.floorplan = fp;

  // ── entities: always at card level ──
  let allEntities;
  // A single explicit floor keeps its wrapper (name/elevation/height)
  if (config.floors?.length > 0) {
    // Collect entities from all floors into a flat card-level array
    allEntities = config.floors.flatMap(f => f.entities || []);
  } else {
    allEntities = config.entities || [];
  }
  const entities = serializeEntities(allEntities, sf);
  if (entities) output.entities = entities;

  return output;
}
