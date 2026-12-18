import { describe, it, expect } from 'vitest';
import { yamlToConfig } from './yaml-parser.js';

describe('yamlToConfig', () => {
  it('should parse minimal valid YAML', () => {
    const yaml = `
type: 'custom:floorplan-card'
title: 'My Home'
north_offset: 0
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.title).toBe('My Home');
    expect(config.north_offset).toBe(0);
    expect(config.rooms).toEqual([]);
    expect(config.doors).toEqual([]);
    expect(config.windows).toEqual([]);
    expect(config.entities).toEqual([]);
  });

  it('should parse YAML with rooms', () => {
    const yaml = `
title: 'Test'
rooms:
  - id: living
    name: Living Room
    color: '#e2e8f0'
    points:
      - [0, 0]
      - [400, 0]
      - [400, 300]
      - [0, 300]
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.rooms).toHaveLength(1);
    expect(config.rooms[0].id).toBe('living');
    expect(config.rooms[0].name).toBe('Living Room');
    expect(config.rooms[0].color).toBe('#e2e8f0');
    expect(config.rooms[0].points).toEqual([[0, 0], [400, 0], [400, 300], [0, 300]]);
  });

  it('should leave a missing room name absent (card shows no label)', () => {
    const yaml = `
rooms:
  - id: kitchen
    points: [[0,0],[100,0],[100,100],[0,100]]
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.rooms[0]).not.toHaveProperty('name');
  });

  it('should leave a missing room color absent (card default applies)', () => {
    const yaml = `
rooms:
  - id: room1
    points: [[0,0],[100,0],[100,100],[0,100]]
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.rooms[0]).not.toHaveProperty('color');
  });

  it('should parse YAML with doors', () => {
    const yaml = `
title: 'Test'
doors:
  - x: 200
    z: 0
    w: 90
    h: 210
    rot: 0
    swing: 'in'
    entities: ['binary_sensor.door']
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.doors).toHaveLength(1);
    expect(config.doors[0].x).toBe(200);
    expect(config.doors[0].z).toBe(0);
    expect(config.doors[0].w).toBe(90);
    expect(config.doors[0].h).toBe(210);
    expect(config.doors[0].rot).toBe(0);
    expect(config.doors[0].swing).toBe('in');
    expect(config.doors[0].entities).toEqual(['binary_sensor.door']);
  });

  it('should apply door defaults', () => {
    const yaml = `
doors:
  - x: 100
    z: 200
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.doors[0].w).toBe(90);
    expect(config.doors[0].h).toBe(210);
    expect(config.doors[0].rot).toBe(0);
    expect(config.doors[0].swing).toBe('in');
    expect(config.doors[0].entities).toEqual([]);
  });

  it('should parse YAML with windows', () => {
    const yaml = `
windows:
  - x: 300
    z: 0
    w: 150
    h: 120
    y: 90
    rot: 0
    entities: ['sensor.window']
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.windows).toHaveLength(1);
    expect(config.windows[0].x).toBe(300);
    expect(config.windows[0].z).toBe(0);
    expect(config.windows[0].w).toBe(150);
    expect(config.windows[0].h).toBe(120);
    expect(config.windows[0].y).toBe(90);
    expect(config.windows[0].rot).toBe(0);
    expect(config.windows[0].entities).toEqual(['sensor.window']);
  });

  it('should apply window defaults', () => {
    const yaml = `
windows:
  - x: 100
    z: 100
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.windows[0].w).toBe(150);
    expect(config.windows[0].h).toBe(120);
    expect(config.windows[0].y).toBe(90);
    expect(config.windows[0].rot).toBe(0);
    expect(config.windows[0].entities).toEqual([]);
  });

  it('should parse YAML with entities', () => {
    const yaml = `
rooms:
  - id: living
    points: [[0,0],[400,0],[400,300],[0,300]]
entities:
  - entity_id: 'light.living'
    room: 'living'
    type: 'light'
    x: 100
    z: 150
    height_offset: 0.8
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.entities).toHaveLength(1);
    expect(config.entities[0].entity_id).toBe('light.living');
    expect(config.entities[0].room).toBe('living');
    expect(config.entities[0].type).toBe('light');
    expect(config.entities[0].x).toBe(100);
    expect(config.entities[0].z).toBe(150);
    expect(config.entities[0].height_offset).toBe(0.8);
  });

  it('should apply entity defaults', () => {
    const yaml = `
rooms:
  - id: room1
    points: [[0,0],[100,0],[100,100],[0,100]]
entities:
  - entity_id: 'sensor.test'
    room: 'room1'
`;
    const { config, errors } = yamlToConfig(yaml);
    // Missing type stays missing so the saved config is unchanged
    expect(config.entities[0]).not.toHaveProperty('type');
    // Auto-placed by the card at the room's interior centre; pinned so the editor can drag it
    expect(config.entities[0].x).toBe(50);
    expect(config.entities[0].z).toBe(50);
    // Absent height_offset stays absent so the card applies its per-type default
    expect(config.entities[0].height_offset).toBeUndefined();
  });

  it('should handle entity with optional properties', () => {
    const yaml = `
rooms:
  - id: living
    points: [[0,0],[400,0],[400,300],[0,300]]
entities:
  - entity_id: 'light.spot'
    room: 'living'
    type: 'light'
    light_type: 'spot'
    fov: 45
    target_offset: {x: 100, z: 50}
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.entities[0].light_type).toBe('spot');
    expect(config.entities[0].fov).toBe(45);
    expect(config.entities[0].target_offset).toEqual({ x: 100, z: 50 });
  });

  it('should return error for invalid YAML syntax', () => {
    const yaml = `
title: 'Invalid
rooms: [unclosed
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config).toBeNull();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('YAML parse error');
  });

  it('should return error for non-object YAML', () => {
    const yaml = 'just a string';
    const { config, errors } = yamlToConfig(yaml);
    expect(config).toBeNull();
    expect(errors).toEqual(['Invalid YAML structure']);
  });

  it('should return error for room without id', () => {
    const yaml = `
rooms:
  - name: Room
    points: [[0,0],[100,0],[100,100],[0,100]]
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toContain('Room 0: missing id');
  });

  it('should return error for room without points', () => {
    const yaml = `
rooms:
  - id: room1
    name: Room
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toContain('Room room1: missing or invalid points');
  });

  it('should return error for room with invalid points (not array)', () => {
    const yaml = `
rooms:
  - id: room1
    points: 'not an array'
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toContain('Room room1: missing or invalid points');
  });

  it('should return error when rooms is not an array', () => {
    const yaml = `
rooms: 'not an array'
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toContain('rooms must be an array');
  });

  it('should handle empty arrays gracefully', () => {
    const yaml = `
rooms: []
doors: []
windows: []
entities: []
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.rooms).toEqual([]);
    expect(config.doors).toEqual([]);
    expect(config.windows).toEqual([]);
    expect(config.entities).toEqual([]);
  });

  it('should handle null values gracefully', () => {
    const yaml = `
title: null
north_offset: null
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.title).toBe('');
    expect(config.north_offset).toBe(0);
  });

  it('should handle complex multi-room configuration', () => {
    const yaml = `
title: 'Complex Home'
north_offset: 90
rooms:
  - id: living
    name: Living Room
    color: '#e2e8f0'
    points: [[0,0],[400,0],[400,300],[0,300]]
  - id: kitchen
    name: Kitchen
    color: '#fef3c7'
    points: [[400,0],[700,0],[700,300],[400,300]]
doors:
  - x: 400
    z: 150
    w: 90
    rot: 90
windows:
  - x: 200
    z: 0
    w: 150
entities:
  - entity_id: 'light.living'
    room: 'living'
    type: 'light'
  - entity_id: 'light.kitchen'
    room: 'kitchen'
    type: 'light'
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.title).toBe('Complex Home');
    expect(config.north_offset).toBe(90);
    expect(config.rooms).toHaveLength(2);
    expect(config.doors).toHaveLength(1);
    expect(config.windows).toHaveLength(1);
    expect(config.entities).toHaveLength(2);
  });

  it('should preserve open_walls for rooms', () => {
    const yaml = `
rooms:
  - id: terrace
    points: [[0,0],[300,0],[300,200],[0,200]]
    open_walls: [0, 2]
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.rooms[0].open_walls).toEqual([0, 2]);
  });

  it('should default open_walls to empty array if missing', () => {
    const yaml = `
rooms:
  - id: room1
    points: [[0,0],[100,0],[100,100],[0,100]]
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.rooms[0].open_walls).toEqual([]);
  });

  it('should handle entity_id fallback to unknown.entity', () => {
    const yaml = `
rooms:
  - id: room1
    points: [[0,0],[100,0],[100,100],[0,100]]
entities:
  - room: 'room1'
    type: 'sensor'
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.entities[0].entity_id).toBe('unknown.entity');
  });

  it('should handle negative coordinates', () => {
    const yaml = `
rooms:
  - id: neg
    points: [[-100,-100],[100,-100],[100,100],[-100,100]]
doors:
  - x: -50
    z: -50
windows:
  - x: -75
    z: 0
entities:
  - entity_id: 'light.neg'
    room: 'neg'
    x: -50
    z: -50
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.rooms[0].points).toEqual([[-100, -100], [100, -100], [100, 100], [-100, 100]]);
    expect(config.doors[0].x).toBe(-50);
    expect(config.windows[0].x).toBe(-75);
    expect(config.entities[0].x).toBe(-50);
  });

  it('should handle very large coordinates', () => {
    const yaml = `
rooms:
  - id: huge
    points: [[0,0],[10000,0],[10000,10000],[0,10000]]
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(config.rooms[0].points).toEqual([[0, 0], [10000, 0], [10000, 10000], [0, 10000]]);
  });

  it('should handle empty string YAML', () => {
    const { config, errors } = yamlToConfig('');
    expect(config).toBeNull();
    expect(errors).toEqual(['Invalid YAML structure']);
  });

  it('should handle whitespace-only YAML', () => {
    const { config, errors } = yamlToConfig('   \n\n   ');
    expect(config).toBeNull();
    expect(errors).toEqual(['Invalid YAML structure']);
  });

  // ── Card YAML format (new schema with floorplan: wrapper) ──

  it('should parse card YAML with floorplan: wrapper', () => {
    const yaml = `
type: 'custom:floorplan-card'
title: 'My Home'
north_offset: 45
floorplan:
  rooms:
    - id: living
      name: Living Room
      color: '#e2e8f0'
      points:
        - [0, 0]
        - [400, 0]
        - [400, 300]
        - [0, 300]
entities:
  - entity_id: 'light.living'
    room: 'living'
    type: 'light'
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.title).toBe('My Home');
    expect(config.north_offset).toBe(45);
    expect(config.rooms).toHaveLength(1);
    expect(config.rooms[0].id).toBe('living');
    expect(config.entities).toHaveLength(1);
    expect(config.entities[0].entity_id).toBe('light.living');
  });

  it('should parse card YAML with floorplan: doors and windows', () => {
    const yaml = `
type: 'custom:floorplan-card'
floorplan:
  rooms:
    - id: hall
      points: [[0,0],[200,0],[200,200],[0,200]]
  doors:
    - x: 100
      z: 0
      w: 90
      rot: 0
  windows:
    - x: 0
      z: 100
      w: 120
entities: []
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.rooms).toHaveLength(1);
    expect(config.doors).toHaveLength(1);
    expect(config.doors[0].x).toBe(100);
    expect(config.windows).toHaveLength(1);
    expect(config.windows[0].x).toBe(0);
    expect(config.entities).toHaveLength(0);
  });

  it('should parse floorplan-only YAML (no floorplan: wrapper, no entities)', () => {
    const yaml = `
rooms:
  - id: bedroom
    points: [[0,0],[300,0],[300,250],[0,250]]
doors:
  - x: 150
    z: 0
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.rooms).toHaveLength(1);
    expect(config.rooms[0].id).toBe('bedroom');
    expect(config.doors).toHaveLength(1);
    expect(config.entities).toHaveLength(0);
  });

  it('should parse multi-floor card YAML with floorplan: floors', () => {
    const yaml = `
type: 'custom:floorplan-card'
title: 'Two Story'
floorplan:
  floors:
    - id: 0
      name: 'Ground'
      elevation: 0
      height: 300
      rooms:
        - id: living
          points: [[0,0],[400,0],[400,300],[0,300]]
    - id: 1
      name: 'First'
      elevation: 300
      height: 300
      rooms:
        - id: bedroom
          points: [[0,0],[400,0],[400,300],[0,300]]
entities:
  - entity_id: 'light.living'
    room: 'living'
    type: 'light'
  - entity_id: 'light.bedroom'
    room: 'bedroom'
    type: 'light'
`;
    const { config, errors } = yamlToConfig(yaml);
    expect(errors).toEqual([]);
    expect(config.floors).toHaveLength(2);
    expect(config.floors[0].name).toBe('Ground');
    expect(config.floors[1].name).toBe('First');
    // Entities distributed to correct floors
    expect(config.floors[0].entities).toHaveLength(1);
    expect(config.floors[0].entities[0].entity_id).toBe('light.living');
    expect(config.floors[1].entities).toHaveLength(1);
    expect(config.floors[1].entities[0].entity_id).toBe('light.bedroom');
  });

   it('should isolate entities in card YAML from architectural data in floorplan:', () => {
     // entities at root level should NOT be treated as part of floorplan structure
     const yaml = `
 type: 'custom:floorplan-card'
 floorplan:
   rooms:
     - id: r1
       points: [[0,0],[100,0],[100,100],[0,100]]
 entities:
   - entity_id: 'sensor.temp'
     room: 'r1'
     type: 'sensor'
     height_offset: 0.5
  `;
     const { config, errors } = yamlToConfig(yaml);
     expect(errors).toEqual([]);
     expect(config.rooms).toHaveLength(1);
     expect(config.entities).toHaveLength(1);
     expect(config.entities[0].height_offset).toBe(0.5);
   });

   it('should apply door_type default to single when missing', () => {
     const yaml = `
 doors:
   - x: 100
     z: 200
 `;
     const { config, errors } = yamlToConfig(yaml);
     expect(errors).toEqual([]);
     expect(config.doors[0].door_type).toBe('single');
   });

   it('should preserve door_type when specified as double', () => {
     const yaml = `
 doors:
   - x: 100
     z: 200
     door_type: 'double'
 `;
     const { config, errors } = yamlToConfig(yaml);
     expect(errors).toEqual([]);
     expect(config.doors[0].door_type).toBe('double');
   });

   it('should apply window_type default to standard when missing', () => {
     const yaml = `
 windows:
   - x: 100
     z: 100
 `;
     const { config, errors } = yamlToConfig(yaml);
     expect(errors).toEqual([]);
     expect(config.windows[0].window_type).toBe('standard');
   });

   it('should preserve window_type when specified as french', () => {
     const yaml = `
 windows:
   - x: 100
     z: 100
     window_type: 'french'
 `;
     const { config, errors } = yamlToConfig(yaml);
     expect(errors).toEqual([]);
     expect(config.windows[0].window_type).toBe('french');
   });
 });
