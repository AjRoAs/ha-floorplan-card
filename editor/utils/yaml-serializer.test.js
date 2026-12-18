import { describe, it, expect } from 'vitest';
import { configToYaml, configToFloorplanYaml } from './yaml-serializer.js';
import * as yaml from 'js-yaml';

describe('configToYaml', () => {
  it('should serialize minimal config', () => {
    const config = { title: 'My Home', north_offset: 0, rooms: [], doors: [], windows: [], entities: [] };
    const result = configToYaml(config);
    const parsed = yaml.load(result);

    expect(parsed.type).toBe('custom:floorplan-card');
    expect(parsed.title).toBe('My Home');
    expect(parsed.north_offset).toBe(0);
    // architectural data under floorplan:, empty = omitted
    expect(parsed.floorplan).toBeUndefined();
    expect(parsed.entities).toBeUndefined();
  });

  it('should serialize rooms under floorplan: key', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'living', name: 'Living Room', color: '#e2e8f0', points: [[0,0],[400,0],[400,300],[0,300]], open_walls: [] }],
      doors: [], windows: [], entities: []
    };
    const result = configToYaml(config);
    const parsed = yaml.load(result);

    expect(parsed.floorplan.rooms).toHaveLength(1);
    expect(parsed.floorplan.rooms[0].id).toBe('living');
    expect(parsed.floorplan.rooms[0].name).toBe('Living Room');
    expect(parsed.floorplan.rooms[0].color).toBe('#e2e8f0');
    expect(parsed.floorplan.rooms[0].points).toEqual([[0,0],[400,0],[400,300],[0,300]]);
    expect(parsed.floorplan.rooms[0].open_walls).toBeUndefined(); // empty omitted
  });

  it('should include open_walls when not empty', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'terrace', name: 'Terrace', color: '#dbeafe', points: [[0,0],[300,0],[300,200],[0,200]], open_walls: [0, 2] }],
      doors: [], windows: [], entities: []
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.floorplan.rooms[0].open_walls).toEqual([0, 2]);
  });

  it('should serialize doors under floorplan: key', () => {
    const config = {
      title: 'Test', north_offset: 0, rooms: [],
      doors: [{ x: 200, z: 0, w: 90, h: 210, rot: 0, swing: 'in', entities: ['binary_sensor.door'] }],
      windows: [], entities: []
    };
    const parsed = yaml.load(configToYaml(config));

    expect(parsed.floorplan.doors).toHaveLength(1);
    expect(parsed.floorplan.doors[0].x).toBe(200);
    expect(parsed.floorplan.doors[0].z).toBe(0);
    expect(parsed.floorplan.doors[0].swing).toBeUndefined(); // 'in' is default, omitted
    expect(parsed.floorplan.doors[0].entities).toEqual(['binary_sensor.door']);
  });

  it('should include swing when not default', () => {
    const config = {
      title: 'Test', north_offset: 0, rooms: [],
      doors: [{ x: 200, z: 0, w: 90, h: 210, rot: 0, swing: 'out', entities: [] }],
      windows: [], entities: []
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.floorplan.doors[0].swing).toBe('out');
  });

  it('should omit empty entities array from door', () => {
    const config = {
      title: 'Test', north_offset: 0, rooms: [],
      doors: [{ x: 200, z: 0, w: 90, h: 210, rot: 0, swing: 'in', entities: [] }],
      windows: [], entities: []
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.floorplan.doors[0].entities).toBeUndefined();
  });

  it('should serialize windows under floorplan: key', () => {
    const config = {
      title: 'Test', north_offset: 0, rooms: [], doors: [],
      windows: [{ x: 300, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: ['sensor.window'] }],
      entities: []
    };
    const parsed = yaml.load(configToYaml(config));

    expect(parsed.floorplan.windows).toHaveLength(1);
    expect(parsed.floorplan.windows[0].x).toBe(300);
    expect(parsed.floorplan.windows[0].entities).toEqual(['sensor.window']);
  });

  it('should omit empty entities array from window', () => {
    const config = {
      title: 'Test', north_offset: 0, rooms: [], doors: [],
      windows: [{ x: 300, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }],
      entities: []
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.floorplan.windows[0].entities).toBeUndefined();
  });

  it('should serialize entities at card root (not inside floorplan)', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0', points: [[0,0],[400,0],[400,300],[0,300]], open_walls: [] }],
      doors: [], windows: [],
      entities: [{ entity_id: 'light.living', room: 'living', type: 'light', x: 100, z: 150, height_offset: 0.8 }]
    };
    const parsed = yaml.load(configToYaml(config));

    expect(parsed.entities).toHaveLength(1);
    expect(parsed.entities[0].entity_id).toBe('light.living');
    expect(parsed.entities[0].room).toBe('living');
    expect(parsed.entities[0].type).toBe('light');
    // entities must NOT be inside floorplan:
    expect(parsed.floorplan.entities).toBeUndefined();
  });

  it('should include light_type for light entities', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0', points: [[0,0],[100,0],[100,100],[0,100]], open_walls: [] }],
      doors: [], windows: [],
      entities: [{ entity_id: 'light.spot', room: 'living', type: 'light', light_type: 'spot', x: 50, z: 50, height_offset: 0.8 }]
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.entities[0].light_type).toBe('spot');
  });

  it('should include fov when present', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0', points: [[0,0],[100,0],[100,100],[0,100]], open_walls: [] }],
      doors: [], windows: [],
      entities: [{ entity_id: 'camera.front', room: 'living', type: 'camera', fov: 45, x: 50, z: 50, height_offset: 0.9 }]
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.entities[0].fov).toBe(45);
  });

  it('should include target_offset when present', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0', points: [[0,0],[100,0],[100,100],[0,100]], open_walls: [] }],
      doors: [], windows: [],
      entities: [{ entity_id: 'camera.front', room: 'living', type: 'camera', target_offset: { x: 100, z: 50 }, x: 50, z: 50, height_offset: 0.9 }]
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.entities[0].target_offset).toEqual({ x: 100, z: 50 });
  });

  it('should handle multiple rooms, doors, windows, and entities', () => {
    const config = {
      title: 'Complex Home', north_offset: 90,
      rooms: [
        { id: 'living', name: 'Living', color: '#e2e8f0', points: [[0,0],[400,0],[400,300],[0,300]], open_walls: [] },
        { id: 'kitchen', name: 'Kitchen', color: '#fef3c7', points: [[400,0],[700,0],[700,300],[400,300]], open_walls: [] }
      ],
      doors: [{ x: 400, z: 150, w: 90, h: 210, rot: 90, swing: 'in', entities: ['binary_sensor.door'] }],
      windows: [{ x: 200, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }],
      entities: [
        { entity_id: 'light.living', room: 'living', type: 'light', x: 100, z: 150, height_offset: 0.8 },
        { entity_id: 'light.kitchen', room: 'kitchen', type: 'light', x: 50, z: 150, height_offset: 0.8 }
      ]
    };
    const parsed = yaml.load(configToYaml(config));

    expect(parsed.title).toBe('Complex Home');
    expect(parsed.north_offset).toBe(90);
    expect(parsed.floorplan.rooms).toHaveLength(2);
    expect(parsed.floorplan.doors).toHaveLength(1);
    expect(parsed.floorplan.windows).toHaveLength(1);
    expect(parsed.entities).toHaveLength(2);
  });

  it('should handle null/undefined title gracefully', () => {
    const config = { title: null, north_offset: 0, rooms: [], doors: [], windows: [], entities: [] };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.title).toBe('');
  });

  it('should handle undefined north_offset gracefully', () => {
    const config = { title: 'Test', north_offset: undefined, rooms: [], doors: [], windows: [], entities: [] };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.north_offset).toBe(0);
  });

  it('should omit absent height_offset so the card per-type default applies', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'room', name: 'Room', color: '#e2e8f0', points: [[0,0],[100,0],[100,100],[0,100]], open_walls: [] }],
      doors: [], windows: [],
      entities: [{ entity_id: 'sensor.test', room: 'room', type: 'sensor', x: 50, z: 50 }]
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.entities[0]).not.toHaveProperty('height_offset');
  });

  it('should handle entity with height_offset of 0', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'room', name: 'Room', color: '#e2e8f0', points: [[0,0],[100,0],[100,100],[0,100]], open_walls: [] }],
      doors: [], windows: [],
      entities: [{ entity_id: 'sensor.floor', room: 'room', type: 'sensor', x: 50, z: 50, height_offset: 0 }]
    };
    const parsed = yaml.load(configToYaml(config));
    expect(parsed.entities[0].height_offset).toBe(0);
  });

  it('should handle negative coordinates', () => {
    const config = {
      title: 'Test', north_offset: 0,
      rooms: [{ id: 'neg', name: 'Negative', color: '#e2e8f0', points: [[-100,-100],[100,-100],[100,100],[-100,100]], open_walls: [] }],
      doors: [{ x: -50, z: -50, w: 90, h: 210, rot: 0, swing: 'in', entities: [] }],
      windows: [{ x: -75, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }],
      entities: [{ entity_id: 'light.neg', room: 'neg', type: 'light', x: -50, z: -50, height_offset: 0.8 }]
    };
    const parsed = yaml.load(configToYaml(config));

    expect(parsed.floorplan.rooms[0].points).toEqual([[-100,-100],[100,-100],[100,100],[-100,100]]);
    expect(parsed.floorplan.doors[0].x).toBe(-50);
    expect(parsed.floorplan.windows[0].x).toBe(-75);
    expect(parsed.entities[0].x).toBe(-50);
  });

  it('should produce valid YAML string', () => {
    const config = { title: 'Test', north_offset: 0, rooms: [], doors: [], windows: [], entities: [] };
    const result = configToYaml(config);
    expect(typeof result).toBe('string');
    expect(() => yaml.load(result)).not.toThrow();
  });

  it('should not include refs in YAML output', () => {
    const config = { title: 'Test', north_offset: 0, rooms: [], doors: [], windows: [], entities: [] };
    const result = configToYaml(config);
    expect(result).not.toContain('&');
    expect(result).not.toContain('*');
  });

   it('configToFloorplanYaml: should produce floorplan-only YAML without type/title/entities', () => {
     const config = {
       title: 'My Home', north_offset: 0,
       rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0', points: [[0,0],[400,0],[400,300],[0,300]], open_walls: [] }],
       doors: [{ x: 200, z: 0, w: 90, h: 210, rot: 0, swing: 'in', entities: [] }],
       windows: [], entities: [{ entity_id: 'light.living', room: 'living', type: 'light', x: 100, z: 150, height_offset: 0.8 }]
     };
     const result = configToFloorplanYaml(config);
     const parsed = yaml.load(result);

     expect(parsed.type).toBeUndefined();
     expect(parsed.title).toBeUndefined();
     expect(parsed.entities).toBeUndefined();
     expect(parsed.rooms).toHaveLength(1);
     expect(parsed.rooms[0].id).toBe('living');
     expect(parsed.doors).toHaveLength(1);
   });

   it('should omit door_type from YAML when it is single (default)', () => {
     const config = {
       title: 'Test', north_offset: 0,
       rooms: [], doors: [{ x: 100, z: 200, w: 90, h: 210, rot: 0, swing: 'in', door_type: 'single', entities: [] }],
       windows: [], entities: []
     };
     const result = configToYaml(config);
     const parsed = yaml.load(result);

     expect(parsed.floorplan.doors[0].door_type).toBeUndefined();
   });

   it('should include door_type in YAML when it is double', () => {
     const config = {
       title: 'Test', north_offset: 0,
       rooms: [], doors: [{ x: 100, z: 200, w: 90, h: 210, rot: 0, swing: 'in', door_type: 'double', entities: [] }],
       windows: [], entities: []
     };
     const result = configToYaml(config);
     const parsed = yaml.load(result);

     expect(parsed.floorplan.doors[0].door_type).toBe('double');
   });

   it('should omit window_type from YAML when it is standard (default)', () => {
     const config = {
       title: 'Test', north_offset: 0,
       rooms: [], doors: [],
       windows: [{ x: 100, z: 100, w: 150, h: 120, y: 90, rot: 0, window_type: 'standard', entities: [] }],
       entities: []
     };
     const result = configToYaml(config);
     const parsed = yaml.load(result);

     expect(parsed.floorplan.windows[0].window_type).toBeUndefined();
   });

   it('should include window_type in YAML when it is sliding', () => {
     const config = {
       title: 'Test', north_offset: 0,
       rooms: [], doors: [],
       windows: [{ x: 100, z: 100, w: 150, h: 120, y: 90, rot: 0, window_type: 'sliding', entities: [] }],
       entities: []
     };
     const result = configToYaml(config);
     const parsed = yaml.load(result);

     expect(parsed.floorplan.windows[0].window_type).toBe('sliding');
   });
 });
