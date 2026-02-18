import yaml from 'js-yaml';

/**
 * Parse YAML string to editor config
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
      rooms: [],
      doors: [],
      windows: [],
      entities: []
    };

    // Validate and import rooms
    if (parsed.rooms) {
      if (!Array.isArray(parsed.rooms)) {
        errors.push('rooms must be an array');
      } else {
        parsed.rooms.forEach((room, i) => {
          if (!room.id) {
            errors.push(`Room ${i}: missing id`);
            return;
          }
          if (!room.points || !Array.isArray(room.points)) {
            errors.push(`Room ${room.id}: missing or invalid points`);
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
          config.rooms.push(roomObj);
        });
      }
    }

    // Import doors
    if (parsed.doors && Array.isArray(parsed.doors)) {
      config.doors = parsed.doors.map(door => ({
        x: door.x || 0,
        z: door.z || 0,
        w: door.w || 90,
        h: door.h || 210,
        rot: door.rot || 0,
        swing: door.swing || 'in',
        entities: door.entities || []
      }));
    }

    // Import windows
    if (parsed.windows && Array.isArray(parsed.windows)) {
      config.windows = parsed.windows.map(window => ({
        x: window.x || 0,
        z: window.z || 0,
        w: window.w || 150,
        h: window.h || 120,
        y: window.y || 90,
        rot: window.rot || 0,
        entities: window.entities || []
      }));
    }

    // Import entities (convert relative to absolute coordinates)
    if (parsed.entities && Array.isArray(parsed.entities)) {
      const roomMap = new Map(config.rooms.map(r => [r.id, r]));

      config.entities = parsed.entities.map(entity => {
        const room = roomMap.get(entity.room);

        // Entity coordinates are already relative to room in YAML
        let x = entity.x || 0;
        let z = entity.z || 0;

        return {
          entity_id: entity.entity_id || 'unknown.entity',
          room: entity.room,
          type: entity.type || 'other',
          x: x,
          z: z,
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
        };
      });
    }

    // ── Strict validation ──
    const roomIds = new Set();
    for (const room of config.rooms) {
      if (roomIds.has(room.id)) errors.push(`Duplicate room ID: "${room.id}"`);
      roomIds.add(room.id);
      if (room.points.length < 3) errors.push(`Room "${room.id}": needs at least 3 vertices (has ${room.points.length})`);
    }
    for (const door of config.doors) {
      if (door.rot != null && (door.rot < 0 || door.rot > 360)) errors.push(`Door at (${door.x},${door.z}): rot should be 0-360`);
      if (door.w != null && door.w <= 0) errors.push(`Door at (${door.x},${door.z}): width must be > 0`);
      if (door.h != null && door.h <= 0) errors.push(`Door at (${door.x},${door.z}): height must be > 0`);
    }
    for (const win of config.windows) {
      if (win.rot != null && (win.rot < 0 || win.rot > 360)) errors.push(`Window at (${win.x},${win.z}): rot should be 0-360`);
      if (win.w != null && win.w <= 0) errors.push(`Window at (${win.x},${win.z}): width must be > 0`);
    }
    for (const ent of config.entities) {
      if (ent.entity_id && !ent.entity_id.includes('.')) {
        errors.push(`Entity "${ent.entity_id}": ID should be "domain.name" format`);
      }
      if (ent.room && !roomIds.has(ent.room)) {
        errors.push(`Entity "${ent.entity_id}": references unknown room "${ent.room}"`);
      }
    }

    return { config, errors };

  } catch (err) {
    return { config: null, errors: [`YAML parse error: ${err.message}`] };
  }
}
