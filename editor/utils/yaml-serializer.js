import yaml from 'js-yaml';

/**
 * Convert editor config to YAML for Home Assistant
 */
export function configToYaml(config) {
  const output = {
    type: 'custom:floorplan-card',
    title: config.title || '',
    north_offset: config.north_offset || 0,
  };

  // Add rooms
  if (config.rooms?.length > 0) {
    output.rooms = config.rooms.map(room => ({
      id: room.id,
      name: room.name,
      color: room.color,
      points: room.points,
      ...(room.open_walls?.length > 0 ? { open_walls: room.open_walls } : {})
    }));
  }

  // Add doors
  if (config.doors?.length > 0) {
    output.doors = config.doors.map(door => ({
      x: door.x,
      z: door.z,
      w: door.w,
      h: door.h,
      rot: door.rot,
      ...(door.swing && door.swing !== 'in' ? { swing: door.swing } : {}),
      ...(door.entities?.length > 0 ? { entities: door.entities } : {})
    }));
  }

  // Add windows
  if (config.windows?.length > 0) {
    output.windows = config.windows.map(window => ({
      x: window.x,
      z: window.z,
      w: window.w,
      h: window.h,
      rot: window.rot,
      y: window.y || 90,
      ...(window.entities?.length > 0 ? { entities: window.entities } : {})
    }));
  }

  // Add entities
  if (config.entities?.length > 0) {
    output.entities = config.entities.map(entity => {
      const result = {
        entity_id: entity.entity_id,
        room: entity.room,
        type: entity.type,
        x: entity.x,
        z: entity.z,
        height_offset: entity.height_offset ?? 0.8
      };

      if (entity.type === 'light' && entity.light_type) {
        result.light_type = entity.light_type;
      }
      if (entity.fov) {
        result.fov = entity.fov;
      }
      if (entity.target_offset) {
        result.target_offset = entity.target_offset;
      }

      return result;
    });
  }

  return yaml.dump(output, {
    lineWidth: -1,
    noRefs: true,
    sortKeys: false
  });
}
