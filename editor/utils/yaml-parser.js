import * as yaml from 'js-yaml';
import { t } from '../../src/i18n/index.js';
import { FLOOR_DEFAULTS, DOOR_WIDTH, DOOR_HEIGHT, WINDOW_HEIGHT, WINDOW_WIDTH, WINDOW_ELEVATION } from '../constants.js';
import { distributePointsInPolygon, interiorCenter } from '../../src/utils/polygon.js';
import { getRoomMinBounds } from '../../src/utils/floorplanLogic.js';

const KNOWN_KEYS = {
  room: ['id', 'name', 'color', 'floor_material', 'points', 'open_walls', 'walls', 'center', 'height', 'area_id'],
  door: ['x', 'z', 'w', 'h', 'rot', 'swing', 'door_type', 'entities', 'entity_id', 'offset'],
  window: ['x', 'z', 'w', 'h', 'y', 'rot', 'window_type', 'entities', 'entity_id', 'width_percent', 'height_percent'],
  aesthetic: ['id', 'type', 'name', 'room', 'x', 'z', 'w', 'd', 'h3d', 'rot', 'color', 'entity_id'],
  entity: ['entity_id', 'room', 'type', 'x', 'z', 'height_offset', 'light_type', 'fov', 'fov_range',
    'target_offset', 'icon', 'name_override', 'rot', 'length', 'angle'],
  floor: ['id', 'name', 'elevation', 'height', 'rooms', 'doors', 'windows', 'aesthetics', 'entities'],
};

/**
 * Keys the editor does not model are kept in `_extra` so the serializer can write them back
 * untouched (the Lovelace editor must never drop user config).
 */
function extraFields(raw, kind) {
  const known = KNOWN_KEYS[kind];
  const extra = {};
  const meta = {};
  for (const key of Object.keys(raw)) {
    // Editor-only metadata (ignored by the card) is modelled on every element kind except floors
    if (kind !== 'floor' && key === 'locked') { if (raw.locked === true) meta.locked = true; } else if (kind !== 'floor' && key === 'group') { if (raw.group) meta.group = String(raw.group); } else if (!known.includes(key)) extra[key] = raw[key];
  }
  return Object.keys(extra).length ? { ...meta, _extra: extra } : meta;
}

/**
 * Entities without x/z are auto-placed by the card. The editor needs concrete coordinates
 * to draw and drag them, so pin them to the same slots the card computes (room-relative).
 */
function materializeAutoPositions(rooms, entities) {
  const byRoom = new Map();
  for (const ent of entities) {
    if (ent.x !== undefined || ent.z !== undefined || !ent.room) continue;
    if (!byRoom.has(ent.room)) byRoom.set(ent.room, []);
    byRoom.get(ent.room).push(ent);
  }
  for (const room of rooms) {
    const ents = byRoom.get(room.id);
    if (!ents || room.points.length < 3) continue;
    const seed = room.center ?? interiorCenter(room.points);
    const spots = distributePointsInPolygon(room.points, ents.length, seed);
    const { minX, minZ } = getRoomMinBounds(room);
    ents.forEach((ent, i) => {
      ent.x = Math.round(spots[i].x - minX);
      ent.z = Math.round(spots[i].z - minZ);
    });
  }
}

/**
 * Parse a raw rooms array into validated room objects.
 * @param {Array} rawRooms
 * @param {string[]} errors - collects validation errors
 * @param {string} prefix - error prefix for context (e.g. "Floor 0 > ")
 * @returns {Object[]}
 */
function parseRooms(rawRooms, errors, prefix = '') {
  if (!rawRooms) return [];
  if (!Array.isArray(rawRooms)) {
    errors.push(`${prefix}rooms must be an array`);
    return [];
  }
  const rooms = [];
  rawRooms.forEach((room, i) => {
    if (!room.id) { errors.push(`${prefix}Room ${i}: missing id`); return; }
    if (!room.points || !Array.isArray(room.points)) {
      errors.push(`${prefix}Room ${room.id}: missing or invalid points`);
      return;
    }
    const roomObj = {
      ...extraFields(room, 'room'),
      id: room.id,
      // No name = no label on the card; keep it that way
      ...(room.name ? { name: room.name } : {}),
      // Absent colour stays absent: the card has its own default
      ...(room.color ? { color: room.color } : {}),
      points: room.points,
      open_walls: room.open_walls || []
    };
    if (Array.isArray(room.walls)) roomObj.walls = room.walls;
    if (room.center && typeof room.center === 'object') {
      roomObj.center = { x: room.center.x || 0, z: room.center.z || 0 };
    }
    if (typeof room.height === 'number') roomObj.height = room.height;
    if (room.floor_material) roomObj.floor_material = room.floor_material;
    if (room.area_id) roomObj.area_id = room.area_id;
    rooms.push(roomObj);
  });
  return rooms;
}

function parseDoors(rawDoors) {
  if (!rawDoors || !Array.isArray(rawDoors)) return [];
  return rawDoors.map(door => ({
    ...extraFields(door, 'door'),
    x: door.x ?? 0,
    z: door.z ?? 0,
    w: door.w ?? DOOR_WIDTH,
    h: door.h ?? DOOR_HEIGHT,
    rot: door.rot ?? 0,
    swing: door.swing || 'in',
    door_type: door.door_type || 'single',
    entities: door.entities || (door.entity_id ? [door.entity_id] : []),
    ...(door.offset != null ? { offset: door.offset } : {})
  }));
}

function parseWindows(rawWindows) {
  if (!rawWindows || !Array.isArray(rawWindows)) return [];
  return rawWindows.map(w => {
    const windowType = w.window_type || 'standard';
    const defaultY = windowType === 'french' ? 0 : WINDOW_ELEVATION;
    const defaultH = windowType === 'french' ? DOOR_HEIGHT : WINDOW_HEIGHT;
    const result = {
      ...extraFields(w, 'window'),
      x: w.x ?? 0,
      z: w.z ?? 0,
      // With width_percent/height_percent the card derives w/h; a default here would override it
      w: w.w ?? (w.width_percent != null ? undefined : WINDOW_WIDTH),
      h: w.h ?? (w.height_percent != null ? undefined : defaultH),
      y: w.y ?? defaultY,
      rot: w.rot ?? 0,
      window_type: windowType,
      entities: w.entities || (w.entity_id ? [w.entity_id] : []),
      ...(w.width_percent != null ? { width_percent: w.width_percent } : {}),
      ...(w.height_percent != null ? { height_percent: w.height_percent } : {})
    };
    return result;
  });
}

function parseAesthetics(rawAesthetics) {
  if (!rawAesthetics || !Array.isArray(rawAesthetics)) return [];
  return rawAesthetics.map((a, i) => ({
    ...extraFields(a, 'aesthetic'),
    id: a.id || `aesthetic_${i}`,
    type: a.type || 'custom',
    name: a.name || '',
    room: a.room || null,
    x: a.x ?? 0,
    z: a.z ?? 0,
    w: a.w ?? 100,
    d: a.d ?? 100,
    ...(typeof a.h3d === 'number' ? { h3d: a.h3d } : {}),
    rot: a.rot ?? 0,
    ...(a.color ? { color: a.color } : {}),
    ...(a.entity_id ? { entity_id: a.entity_id } : {})
  }));
}

function parseEntities(rawEntities, roomIds) {
  if (!rawEntities || !Array.isArray(rawEntities)) return [];
  return rawEntities.map(entity => ({
    ...extraFields(entity, 'entity'),
    entity_id: entity.entity_id || 'unknown.entity',
    room: entity.room,
    ...(entity.type ? { type: entity.type } : {}),
    x: entity.x,
    z: entity.z,
    // Absent height_offset keeps the card's per-type default
    ...(entity.height_offset != null ? { height_offset: entity.height_offset } : {}),
    ...(entity.light_type ? { light_type: entity.light_type } : {}),
    ...(entity.fov != null ? { fov: entity.fov } : {}),
    ...(entity.fov_range != null ? { fov_range: entity.fov_range } : {}),
    ...(entity.target_offset ? { target_offset: entity.target_offset } : {}),
    ...(entity.icon ? { icon: entity.icon } : {}),
    ...(entity.name_override ? { name_override: entity.name_override } : {}),
    ...(entity.rot != null ? { rot: entity.rot } : {}),
    ...(entity.length != null ? { length: entity.length } : {}),
    ...(entity.angle != null ? { angle: entity.angle } : {})
  }));
}

/**
 * Run strict validation on a set of rooms/doors/windows/entities.
 */
function validateFloorData(rooms, doors, windows, entities, errors, prefix = '') {
  const roomIds = new Set();
  for (const room of rooms) {
    if (roomIds.has(room.id)) errors.push(`${prefix}Duplicate room ID: "${room.id}"`);
    roomIds.add(room.id);
    if (room.points.length < 3) errors.push(`${prefix}Room "${room.id}": needs at least 3 vertices (has ${room.points.length})`);
  }
  for (const door of doors) {
    if (door.rot != null && (door.rot < 0 || door.rot > 360)) errors.push(`${prefix}Door at (${door.x},${door.z}): rot should be 0-360`);
    if (door.w != null && door.w <= 0) errors.push(`${prefix}Door at (${door.x},${door.z}): width must be > 0`);
    if (door.h != null && door.h <= 0) errors.push(`${prefix}Door at (${door.x},${door.z}): height must be > 0`);
  }
  for (const win of windows) {
    if (win.rot != null && (win.rot < 0 || win.rot > 360)) errors.push(`${prefix}Window at (${win.x},${win.z}): rot should be 0-360`);
    if (win.w != null && win.w <= 0) errors.push(`${prefix}Window at (${win.x},${win.z}): width must be > 0`);
  }
  for (const ent of entities) {
    if (ent.entity_id && !ent.entity_id.includes('.')) {
      errors.push(`${prefix}Entity "${ent.entity_id}": ID should be "domain.name" format`);
    }
    if (ent.room && !roomIds.has(ent.room)) {
      errors.push(`${prefix}Entity "${ent.entity_id}": references unknown room "${ent.room}"`);
    }
  }
}

/**
 * Parse YAML string to editor config (internal flat format).
 *
 * Accepts two input formats:
 *   1. Card YAML   – has `floorplan:` key + `entities:` at root (output of configToYaml)
 *   2. Floorplan YAML – has `rooms:` at root, no `type:` / `floorplan:` keys
 *                       (output of importers / configToFloorplanYaml)
 *
 * Always returns the internal flat editor format:
 *   { title, north_offset, rooms, doors, windows, entities, floors? }
 *
 * @param {string} yamlString - YAML content
 * @returns {{ config: Object|null, errors: string[] }}
 */
export function yamlToConfig(yamlString) {
  if (!yamlString || typeof yamlString !== 'string' || !yamlString.trim()) {
    return { config: null, errors: ['Invalid YAML structure'] };
  }
  let parsed;
  try {
    parsed = yaml.load(yamlString);
  } catch (err) {
    return { config: null, errors: [`YAML parse error: ${err.message}`] };
  }
  return parseCardConfig(parsed);
}

/**
 * Parse an already-loaded card/floorplan object (e.g. the Lovelace card config) into the
 * internal flat editor format. Never mutates the input.
 * @param {Object} parsed
 * @returns {{ config: Object|null, errors: string[] }}
 */
export function parseCardConfig(parsed) {
  const errors = [];
  if (!parsed || typeof parsed !== 'object') {
    return { config: null, errors: ['Invalid YAML structure'] };
  }
  try {
    const config = {
      title: parsed.title || '',
      north_offset: parsed.north_offset || 0,
      scale_factor: typeof parsed.scale_factor === 'number' ? parsed.scale_factor : 1,
      // Always present (possibly undefined) so loading a config clears the previous card's value
      default_view: parsed.default_view || undefined,
      levels: 1,
      floors: [],
      rooms: [],
      doors: [],
      windows: [],
      entities: [],
      aesthetics: []
    };

    // ── Determine source of architectural data ──
    // Card YAML: floorplan: { rooms, doors, windows } or { floors: [] }
    // Floorplan YAML: rooms / doors / windows at root directly
    const fp = parsed.floorplan || parsed; // floorplan: block OR root (for floorplan-only YAMLs)
    const cardEntities = parsed.entities || [];

    // ── Multi-floor ──
    if (fp.floors && Array.isArray(fp.floors) && fp.floors.length > 0) {
      // Build allRoomIds for entity validation
      const allRoomIds = new Set();
      fp.floors.forEach(f => (f.rooms || []).forEach(r => r.id && allRoomIds.add(r.id)));

      // Build roomId → floorIndex map for distributing card-level entities
      const roomFloorMap = new Map();
      fp.floors.forEach((f, i) => (f.rooms || []).forEach(r => roomFloorMap.set(r.id, i)));

      // Parse and validate each floor (no per-floor entities in new schema)
      config.floors = fp.floors.map((f, i) => {
        const prefix = `Floor ${i} > `;
        const rooms = parseRooms(f.rooms, errors, prefix);
        const doors = parseDoors(f.doors);
        const windows = parseWindows(f.windows);
        const aesthetics = parseAesthetics(f.aesthetics);
        validateFloorData(rooms, doors, windows, [], errors, prefix);
        return {
          ...extraFields(f, 'floor'),
          id: f.id ?? i,
          name: f.name ?? (i === 0 ? t('common.floor.ground') : t('common.floor.name', { index: i })),
          elevation: f.elevation ?? i * FLOOR_DEFAULTS.FLOOR_HEIGHT,
          height: f.height ?? FLOOR_DEFAULTS.FLOOR_HEIGHT,
          rooms, doors, windows, aesthetics,
          entities: [] // filled below after card-level entity distribution
        };
      });

      // Parse card-level entities, validate against all room IDs
      const parsedEntities = parseEntities(cardEntities, allRoomIds);
      for (const ent of parsedEntities) {
        if (ent.room && !allRoomIds.has(ent.room)) {
          errors.push(`Entity "${ent.entity_id}": references unknown room "${ent.room}"`);
        }
      }

      // Distribute entities to their floor
      parsedEntities.forEach(e => {
        const fi = (e.room && roomFloorMap.has(e.room)) ? roomFloorMap.get(e.room) : 0;
        config.floors[fi].entities.push(e);
      });
      config.floors.forEach(f => materializeAutoPositions(f.rooms, f.entities));

      config.levels = config.floors.length;

      // Working set = first floor
      const f0 = config.floors[0];
      config.rooms      = f0.rooms;
      config.doors      = f0.doors;
      config.windows    = f0.windows;
      config.entities   = f0.entities;
      config.aesthetics = f0.aesthetics;

      return { config, errors };
    }

    // ── Single-floor ──
    config.rooms = parseRooms(fp.rooms, errors);
    config.doors = parseDoors(fp.doors);
    config.windows = parseWindows(fp.windows);
    config.aesthetics = parseAesthetics(fp.aesthetics);
    const roomIds = new Set(config.rooms.map(r => r.id));
    config.entities = parseEntities(cardEntities, roomIds);
    materializeAutoPositions(config.rooms, config.entities);
    validateFloorData(config.rooms, config.doors, config.windows, config.entities, errors);

    return { config, errors };

  } catch (err) {
    return { config: null, errors: [`Config parse error: ${err.message}`] };
  }
}
