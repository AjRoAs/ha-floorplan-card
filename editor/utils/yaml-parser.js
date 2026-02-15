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
          
          config.rooms.push({
            id: room.id,
            name: room.name || room.id,
            color: room.color || '#e2e8f0',
            points: room.points,
            open_walls: room.open_walls || []
          });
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
        
        // Entity coordinates are relative to room, convert if needed
        let x = entity.x || 0;
        let z = entity.z || 0;
        
        if (room) {
          const roomMinX = Math.min(...room.points.map(p => p[0]));
          const roomMinZ = Math.min(...room.points.map(p => p[1]));
          x = x; // Already relative in YAML
          z = z;
        }
        
        return {
          entity_id: entity.entity_id || 'unknown.entity',
          room: entity.room,
          type: entity.type || 'other',
          x: x,
          z: z,
          height_offset: entity.height_offset ?? 0.8,
          ...(entity.light_type ? { light_type: entity.light_type } : {}),
          ...(entity.fov ? { fov: entity.fov } : {}),
          ...(entity.target_offset ? { target_offset: entity.target_offset } : {})
        };
      });
    }
    
    return { config, errors };
    
  } catch (err) {
    return { config: null, errors: [`YAML parse error: ${err.message}`] };
  }
}
