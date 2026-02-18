import yaml from 'js-yaml';

function serializeRooms(rooms) {
  if (!rooms?.length) return undefined;
  return rooms.map(room => ({
    id: room.id,
    name: room.name,
    color: room.color,
    points: room.points,
    ...(room.open_walls?.length > 0 ? { open_walls: room.open_walls } : {}),
    ...(Array.isArray(room.walls) ? { walls: room.walls } : {}),
    ...(room.center ? { center: room.center } : {}),
    ...(typeof room.height === 'number' ? { height: room.height } : {})
  }));
}

function serializeDoors(doors) {
  if (!doors?.length) return undefined;
  return doors.map(door => ({
    x: door.x,
    z: door.z,
    w: door.w,
    h: door.h,
    rot: door.rot,
    ...(door.swing && door.swing !== 'in' ? { swing: door.swing } : {}),
    ...(door.entities?.length > 0 ? { entities: door.entities } : {})
  }));
}

function serializeWindows(windows) {
  if (!windows?.length) return undefined;
  return windows.map(w => ({
    x: w.x,
    z: w.z,
    w: w.w,
    h: w.h,
    rot: w.rot,
    y: w.y || 90,
    ...(w.entities?.length > 0 ? { entities: w.entities } : {})
  }));
}

function serializeEntities(entities) {
  if (!entities?.length) return undefined;
  return entities.map(entity => {
    const result = {
      entity_id: entity.entity_id,
      room: entity.room,
      type: entity.type,
      x: entity.x,
      z: entity.z,
      height_offset: entity.height_offset ?? 0.8
    };
    if (entity.type === 'light' && entity.light_type) result.light_type = entity.light_type;
    if (entity.fov) result.fov = entity.fov;
    if (entity.target_offset) result.target_offset = entity.target_offset;
    if (entity.fov_range) result.fov_range = entity.fov_range;
    if (entity.icon) result.icon = entity.icon;
    if (entity.name_override) result.name_override = entity.name_override;
    if (entity.rot != null) result.rot = entity.rot;
    if (entity.length != null) result.length = entity.length;
    if (entity.angle != null) result.angle = entity.angle;
    return result;
  });
}

/**
 * Convert editor config to YAML for Home Assistant.
 * Multi-floor configs use floors[]; single-floor uses flat format.
 */
export function configToYaml(config) {
  const output = {
    type: 'custom:floorplan-card',
    title: config.title || '',
    north_offset: config.north_offset || 0,
  };

  // ── Multi-floor format ──
  if (config.floors && config.floors.length > 1) {
    output.levels = config.floors.length;
    output.floors = config.floors.map(floor => {
      const f = {
        id: floor.id,
        name: floor.name,
      };
      if (floor.elevation != null && floor.elevation !== 0) f.elevation = floor.elevation;
      if (floor.height != null && floor.height !== 300) f.height = floor.height;

      const rooms = serializeRooms(floor.rooms);
      const doors = serializeDoors(floor.doors);
      const windows = serializeWindows(floor.windows);
      const entities = serializeEntities(floor.entities);

      if (rooms) f.rooms = rooms;
      if (doors) f.doors = doors;
      if (windows) f.windows = windows;
      if (entities) f.entities = entities;

      return f;
    });

    return yaml.dump(output, { lineWidth: -1, noRefs: true, sortKeys: false });
  }

  // ── Flat format (single floor, backward compatible) ──
  const rooms = serializeRooms(config.rooms);
  const doors = serializeDoors(config.doors);
  const windows = serializeWindows(config.windows);
  const entities = serializeEntities(config.entities);

  if (rooms) output.rooms = rooms;
  if (doors) output.doors = doors;
  if (windows) output.windows = windows;
  if (entities) output.entities = entities;

  return yaml.dump(output, { lineWidth: -1, noRefs: true, sortKeys: false });
}
