import yaml from 'js-yaml';

function scale(n, sf) {
  if (sf == null || sf === 1) return n;
  return typeof n === 'number' ? Math.round(n * sf * 100) / 100 : n;
}

function serializeRooms(rooms, sf = 1) {
  if (!rooms?.length) return undefined;
  return rooms.map(room => ({
    id: room.id,
    name: room.name,
    color: room.color,
    points: room.points?.map(pt => [scale(pt[0], sf), scale(pt[1], sf)]),
    ...(room.open_walls?.length > 0 ? { open_walls: room.open_walls } : {}),
    ...(Array.isArray(room.walls) ? { walls: room.walls } : {}),
    ...(room.center ? { center: { x: scale(room.center.x, sf), z: scale(room.center.z, sf) } } : {}),
    ...(typeof room.height === 'number' ? { height: scale(room.height, sf) } : {})
  }));
}

function serializeDoors(doors, sf = 1) {
  if (!doors?.length) return undefined;
  return doors.map(door => ({
    x: scale(door.x, sf),
    z: scale(door.z, sf),
    w: scale(door.w, sf),
    h: scale(door.h, sf),
    rot: door.rot,
    ...(door.swing && door.swing !== 'in' ? { swing: door.swing } : {}),
    ...(door.entities?.length > 0 ? { entities: door.entities } : {})
  }));
}

function serializeWindows(windows, sf = 1) {
  if (!windows?.length) return undefined;
  return windows.map(w => ({
    x: scale(w.x, sf),
    z: scale(w.z, sf),
    w: scale(w.w, sf),
    h: scale(w.h, sf),
    rot: w.rot,
    y: scale(w.y || 90, sf),
    ...(w.entities?.length > 0 ? { entities: w.entities } : {})
  }));
}

function serializeEntities(entities, sf = 1) {
  if (!entities?.length) return undefined;
  return entities.map(entity => {
    const result = {
      entity_id: entity.entity_id,
      room: entity.room,
      type: entity.type,
      x: scale(entity.x, sf),
      z: scale(entity.z, sf),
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

  const sf = config.scale_factor ?? 1;

  // ── Multi-floor format ──
  if (config.floors && config.floors.length > 1) {
    output.levels = config.floors.length;
    output.floors = config.floors.map(floor => {
      const f = {
        id: floor.id,
        name: floor.name,
      };
      if (floor.elevation != null && floor.elevation !== 0) f.elevation = scale(floor.elevation, sf);
      if (floor.height != null && floor.height !== 300) f.height = scale(floor.height, sf);

      const rooms = serializeRooms(floor.rooms, sf);
      const doors = serializeDoors(floor.doors, sf);
      const windows = serializeWindows(floor.windows, sf);
      const entities = serializeEntities(floor.entities, sf);

      if (rooms) f.rooms = rooms;
      if (doors) f.doors = doors;
      if (windows) f.windows = windows;
      if (entities) f.entities = entities;

      return f;
    });

    return yaml.dump(output, { lineWidth: -1, noRefs: true, sortKeys: false });
  }

  // ── Flat format (single floor, backward compatible) ──
  const rooms = serializeRooms(config.rooms, sf);
  const doors = serializeDoors(config.doors, sf);
  const windows = serializeWindows(config.windows, sf);
  const entities = serializeEntities(config.entities, sf);

  if (rooms) output.rooms = rooms;
  if (doors) output.doors = doors;
  if (windows) output.windows = windows;
  if (entities) output.entities = entities;

  return yaml.dump(output, { lineWidth: -1, noRefs: true, sortKeys: false });
}
