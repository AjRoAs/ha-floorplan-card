import yaml from 'js-yaml';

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
      id: room.id,
      name: room.name || room.id,
      color: room.color || '#e2e8f0',
      points: room.points,
      open_walls: room.open_walls || []
    };
    if (Array.isArray(room.walls)) roomObj.walls = room.walls;
    if (room.center && typeof room.center === 'object') {
      roomObj.center = { x: room.center.x || 0, z: room.center.z || 0 };
    }
    if (typeof room.height === 'number') roomObj.height = room.height;
    rooms.push(roomObj);
  });
  return rooms;
}

function parseDoors(rawDoors) {
  if (!rawDoors || !Array.isArray(rawDoors)) return [];
  return rawDoors.map(door => ({
    x: door.x || 0,
    z: door.z || 0,
    w: door.w || 90,
    h: door.h || 210,
    rot: door.rot || 0,
    swing: door.swing || 'in',
    entities: door.entities || []
  }));
}

function parseWindows(rawWindows) {
  if (!rawWindows || !Array.isArray(rawWindows)) return [];
  return rawWindows.map(w => ({
    x: w.x || 0,
    z: w.z || 0,
    w: w.w || 150,
    h: w.h || 120,
    y: w.y || 90,
    rot: w.rot || 0,
    entities: w.entities || []
  }));
}

function parseEntities(rawEntities, roomIds) {
  if (!rawEntities || !Array.isArray(rawEntities)) return [];
  return rawEntities.map(entity => ({
    entity_id: entity.entity_id || 'unknown.entity',
    room: entity.room,
    type: entity.type || 'other',
    x: entity.x || 0,
    z: entity.z || 0,
    height_offset: entity.height_offset ?? 0.8,
    ...(entity.light_type ? { light_type: entity.light_type } : {}),
    ...(entity.fov ? { fov: entity.fov } : {}),
    ...(entity.fov_range ? { fov_range: entity.fov_range } : {}),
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
 * Parse YAML string to editor config.
 * Supports both flat format (single floor) and floors[] format (multi-floor).
 * @param {string} yamlString - YAML content
 * @returns {Object} - { config, errors }
 */
export function yamlToConfig(yamlString) {
  const errors = [];

  try {
    const parsed = yaml.load(yamlString);

    if (!parsed || typeof parsed !== 'object') {
      return { config: null, errors: ['Invalid YAML structure'] };
    }

    const config = {
      title: parsed.title || '',
      north_offset: parsed.north_offset || 0,
      levels: 1,
      floors: [],
      rooms: [],
      doors: [],
      windows: [],
      entities: []
    };

    // ── Multi-floor format ──
    if (parsed.floors && Array.isArray(parsed.floors) && parsed.floors.length > 0) {
      config.levels = parsed.levels ?? parsed.floors.length;
      config.floors = parsed.floors.map((f, i) => {
        const prefix = `Floor ${i} > `;
        const rooms = parseRooms(f.rooms, errors, prefix);
        const doors = parseDoors(f.doors);
        const windows = parseWindows(f.windows);
        const roomIds = new Set(rooms.map(r => r.id));
        const entities = parseEntities(f.entities, roomIds);
        validateFloorData(rooms, doors, windows, entities, errors, prefix);
        return {
          id: f.id ?? i,
          name: f.name ?? (i === 0 ? 'Planta Baja' : `Piso ${i}`),
          elevation: f.elevation ?? i * 300,
          height: f.height ?? 300,
          rooms, doors, windows, entities
        };
      });

      // Working set = first floor
      if (config.floors.length > 0) {
        const f0 = config.floors[0];
        config.rooms = f0.rooms;
        config.doors = f0.doors;
        config.windows = f0.windows;
        config.entities = f0.entities;
      }

      return { config, errors };
    }

    // ── Flat format (single floor, backward compatible) ──
    config.rooms = parseRooms(parsed.rooms, errors);
    config.doors = parseDoors(parsed.doors);
    config.windows = parseWindows(parsed.windows);
    const roomIds = new Set(config.rooms.map(r => r.id));
    config.entities = parseEntities(parsed.entities, roomIds);
    validateFloorData(config.rooms, config.doors, config.windows, config.entities, errors);

    return { config, errors };

  } catch (err) {
    return { config: null, errors: [`YAML parse error: ${err.message}`] };
  }
}
