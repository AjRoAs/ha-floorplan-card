import { describe, it, expect } from 'vitest';
import { configToYaml } from './yaml-serializer.js';
import yaml from 'js-yaml';

describe('configToYaml', () => {
  it('should serialize minimal config', () => {
    const config = {
      title: 'My Home',
      north_offset: 0,
      rooms: [],
      doors: [],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.type).toBe('custom:floorplan-card');
    expect(parsed.title).toBe('My Home');
    expect(parsed.north_offset).toBe(0);
    expect(parsed.rooms).toBeUndefined();
    expect(parsed.doors).toBeUndefined();
    expect(parsed.windows).toBeUndefined();
    expect(parsed.entities).toBeUndefined();
  });

  it('should serialize config with rooms', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [
        {
          id: 'living',
          name: 'Living Room',
          color: '#e2e8f0',
          points: [[0, 0], [400, 0], [400, 300], [0, 300]],
          open_walls: []
        }
      ],
      doors: [],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.rooms).toHaveLength(1);
    expect(parsed.rooms[0].id).toBe('living');
    expect(parsed.rooms[0].name).toBe('Living Room');
    expect(parsed.rooms[0].color).toBe('#e2e8f0');
    expect(parsed.rooms[0].points).toEqual([[0, 0], [400, 0], [400, 300], [0, 300]]);
    expect(parsed.rooms[0].open_walls).toBeUndefined(); // Empty array omitted
  });

  it('should include open_walls when not empty', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [
        {
          id: 'terrace',
          name: 'Terrace',
          color: '#dbeafe',
          points: [[0, 0], [300, 0], [300, 200], [0, 200]],
          open_walls: [0, 2]
        }
      ],
      doors: [],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.rooms[0].open_walls).toEqual([0, 2]);
  });

  it('should serialize config with doors', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [],
      doors: [
        {
          x: 200,
          z: 0,
          w: 90,
          h: 210,
          rot: 0,
          swing: 'in',
          entities: ['binary_sensor.door']
        }
      ],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.doors).toHaveLength(1);
    expect(parsed.doors[0].x).toBe(200);
    expect(parsed.doors[0].z).toBe(0);
    expect(parsed.doors[0].w).toBe(90);
    expect(parsed.doors[0].h).toBe(210);
    expect(parsed.doors[0].rot).toBe(0);
    expect(parsed.doors[0].swing).toBeUndefined(); // 'in' is default, omitted
    expect(parsed.doors[0].entities).toEqual(['binary_sensor.door']);
  });

  it('should include swing when not default', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [],
      doors: [
        { x: 200, z: 0, w: 90, h: 210, rot: 0, swing: 'out', entities: [] }
      ],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.doors[0].swing).toBe('out');
  });

  it('should omit empty entities array from door', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [],
      doors: [
        { x: 200, z: 0, w: 90, h: 210, rot: 0, swing: 'in', entities: [] }
      ],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.doors[0].entities).toBeUndefined();
  });

  it('should serialize config with windows', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [],
      doors: [],
      windows: [
        {
          x: 300,
          z: 0,
          w: 150,
          h: 120,
          y: 90,
          rot: 0,
          entities: ['sensor.window']
        }
      ],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.windows).toHaveLength(1);
    expect(parsed.windows[0].x).toBe(300);
    expect(parsed.windows[0].z).toBe(0);
    expect(parsed.windows[0].w).toBe(150);
    expect(parsed.windows[0].h).toBe(120);
    expect(parsed.windows[0].y).toBe(90);
    expect(parsed.windows[0].rot).toBe(0);
    expect(parsed.windows[0].entities).toEqual(['sensor.window']);
  });

  it('should omit empty entities array from window', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [],
      doors: [],
      windows: [
        { x: 300, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }
      ],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.windows[0].entities).toBeUndefined();
  });

  it('should serialize config with entities', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [
        { id: 'living', name: 'Living', color: '#e2e8f0', points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] }
      ],
      doors: [],
      windows: [],
      entities: [
        {
          entity_id: 'light.living',
          room: 'living',
          type: 'light',
          x: 100,
          z: 150,
          height_offset: 0.8
        }
      ]
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.entities).toHaveLength(1);
    expect(parsed.entities[0].entity_id).toBe('light.living');
    expect(parsed.entities[0].room).toBe('living');
    expect(parsed.entities[0].type).toBe('light');
    expect(parsed.entities[0].x).toBe(100);
    expect(parsed.entities[0].z).toBe(150);
    expect(parsed.entities[0].height_offset).toBe(0.8);
  });

  it('should include light_type for light entities', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0', points: [[0, 0], [100, 0], [100, 100], [0, 100]], open_walls: [] }],
      doors: [],
      windows: [],
      entities: [
        {
          entity_id: 'light.spot',
          room: 'living',
          type: 'light',
          light_type: 'spot',
          x: 50,
          z: 50,
          height_offset: 0.8
        }
      ]
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.entities[0].light_type).toBe('spot');
  });

  it('should include fov when present', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0', points: [[0, 0], [100, 0], [100, 100], [0, 100]], open_walls: [] }],
      doors: [],
      windows: [],
      entities: [
        {
          entity_id: 'camera.front',
          room: 'living',
          type: 'camera',
          fov: 45,
          x: 50,
          z: 50,
          height_offset: 0.9
        }
      ]
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.entities[0].fov).toBe(45);
  });

  it('should include target_offset when present', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0', points: [[0, 0], [100, 0], [100, 100], [0, 100]], open_walls: [] }],
      doors: [],
      windows: [],
      entities: [
        {
          entity_id: 'camera.front',
          room: 'living',
          type: 'camera',
          target_offset: { x: 100, z: 50 },
          x: 50,
          z: 50,
          height_offset: 0.9
        }
      ]
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.entities[0].target_offset).toEqual({ x: 100, z: 50 });
  });

  it('should handle multiple rooms, doors, windows, and entities', () => {
    const config = {
      title: 'Complex Home',
      north_offset: 90,
      rooms: [
        { id: 'living', name: 'Living', color: '#e2e8f0', points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] },
        { id: 'kitchen', name: 'Kitchen', color: '#fef3c7', points: [[400, 0], [700, 0], [700, 300], [400, 300]], open_walls: [] }
      ],
      doors: [
        { x: 400, z: 150, w: 90, h: 210, rot: 90, swing: 'in', entities: ['binary_sensor.door'] }
      ],
      windows: [
        { x: 200, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }
      ],
      entities: [
        { entity_id: 'light.living', room: 'living', type: 'light', x: 100, z: 150, height_offset: 0.8 },
        { entity_id: 'light.kitchen', room: 'kitchen', type: 'light', x: 50, z: 150, height_offset: 0.8 }
      ]
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.title).toBe('Complex Home');
    expect(parsed.north_offset).toBe(90);
    expect(parsed.rooms).toHaveLength(2);
    expect(parsed.doors).toHaveLength(1);
    expect(parsed.windows).toHaveLength(1);
    expect(parsed.entities).toHaveLength(2);
  });

  it('should handle null/undefined title gracefully', () => {
    const config = {
      title: null,
      north_offset: 0,
      rooms: [],
      doors: [],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.title).toBe('');
  });

  it('should handle undefined north_offset gracefully', () => {
    const config = {
      title: 'Test',
      north_offset: undefined,
      rooms: [],
      doors: [],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.north_offset).toBe(0);
  });

  it('should handle entity without height_offset (use default)', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [{ id: 'room', name: 'Room', color: '#e2e8f0', points: [[0, 0], [100, 0], [100, 100], [0, 100]], open_walls: [] }],
      doors: [],
      windows: [],
      entities: [
        { entity_id: 'sensor.test', room: 'room', type: 'sensor', x: 50, z: 50 }
      ]
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.entities[0].height_offset).toBe(0.8);
  });

  it('should handle entity with height_offset of 0', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [{ id: 'room', name: 'Room', color: '#e2e8f0', points: [[0, 0], [100, 0], [100, 100], [0, 100]], open_walls: [] }],
      doors: [],
      windows: [],
      entities: [
        { entity_id: 'sensor.floor', room: 'room', type: 'sensor', x: 50, z: 50, height_offset: 0 }
      ]
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.entities[0].height_offset).toBe(0);
  });

  it('should handle negative coordinates', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [
        { id: 'neg', name: 'Negative', color: '#e2e8f0', points: [[-100, -100], [100, -100], [100, 100], [-100, 100]], open_walls: [] }
      ],
      doors: [{ x: -50, z: -50, w: 90, h: 210, rot: 0, swing: 'in', entities: [] }],
      windows: [{ x: -75, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }],
      entities: [{ entity_id: 'light.neg', room: 'neg', type: 'light', x: -50, z: -50, height_offset: 0.8 }]
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);
    
    expect(parsed.rooms[0].points).toEqual([[-100, -100], [100, -100], [100, 100], [-100, 100]]);
    expect(parsed.doors[0].x).toBe(-50);
    expect(parsed.windows[0].x).toBe(-75);
    expect(parsed.entities[0].x).toBe(-50);
  });

  it('should produce valid YAML string', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [],
      doors: [],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    
    expect(typeof result).toBe('string');
    expect(() => yaml.load(result)).not.toThrow();
  });

  it('should not include refs in YAML output', () => {
    const config = {
      title: 'Test',
      north_offset: 0,
      rooms: [],
      doors: [],
      windows: [],
      entities: []
    };
    const result = configToYaml(config);
    
    expect(result).not.toContain('&');
    expect(result).not.toContain('*');
  });
});
