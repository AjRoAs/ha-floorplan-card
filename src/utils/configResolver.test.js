import { pointInPolygon, distanceToEdges } from './polygon.js';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  resolveConfig,
  getFloorConfig,
  calculateRoomCenter,
  resolveRoomCenter,
  resolveRooms,
  getItemEntities,
  resolveWindowConfig,
  resolveEntityPosition,
  resolveEntities,
  resolveWindows,
  resolveDoors
} from './configResolver.js';
import { DIMENSIONS, FLOOR_DEFAULTS, STRINGS } from '../constants.js';

describe('configResolver', () => {
  describe('calculateRoomCenter', () => {
    it('calculates centroid of rectangular room', () => {
      const points = [[0, 0], [100, 0], [100, 50], [0, 50]];
      const result = calculateRoomCenter(points);
      expect(result).toEqual({ x: 50, z: 25 });
    });

    it('calculates centroid of L-shaped room', () => {
      const points = [[0, 0], [100, 0], [100, 50], [50, 50], [50, 100], [0, 100]];
      const result = calculateRoomCenter(points);
      // The vertex mean (50, 50) is the inner corner (on a wall), so an interior point is used
      expect(pointInPolygon(result.x, result.z, points)).toBe(true);
      expect(distanceToEdges(result.x, result.z, points)).toBeGreaterThan(10);
    });

    it('returns {x:0, z:0} for empty points array', () => {
      const result = calculateRoomCenter([]);
      expect(result).toEqual({ x: 0, z: 0 });
    });

    it('returns {x:0, z:0} for null points', () => {
      const result = calculateRoomCenter(null);
      expect(result).toEqual({ x: 0, z: 0 });
    });

    it('handles single point', () => {
      const points = [[50, 75]];
      const result = calculateRoomCenter(points);
      expect(result).toEqual({ x: 50, z: 75 });
    });
  });

  describe('resolveRoomCenter', () => {
    it('uses explicit center if provided', () => {
      const room = {
        id: 'test',
        name: 'Test Room',
        points: [[0, 0], [100, 0], [100, 50], [0, 50]],
        center: { x: 60, z: 30 }
      };
      const result = resolveRoomCenter(room);
      expect(result.center).toEqual({ x: 60, z: 30 });
    });

    it('calculates center if not provided', () => {
      const room = {
        id: 'test',
        name: 'Test Room',
        points: [[0, 0], [100, 0], [100, 50], [0, 50]]
      };
      const result = resolveRoomCenter(room);
      expect(result.center).toEqual({ x: 50, z: 25 });
    });

    it('includes all wall segments by default', () => {
      const room = {
        id: 'test',
        points: [[0, 0], [100, 0], [100, 50], [0, 50]]
      };
      const result = resolveRoomCenter(room);
      expect(result.walls).toEqual([0, 1, 2, 3]);
    });

    it('excludes open_walls segments', () => {
      const room = {
        id: 'terrace',
        points: [[0, 0], [300, 0], [300, 200], [0, 200]],
        open_walls: [0, 2]
      };
      const result = resolveRoomCenter(room);
      expect(result.walls).toEqual([1, 3]);
    });

    it('returns empty walls array when all walls are open', () => {
      const room = {
        id: 'pergola',
        points: [[0, 0], [100, 0], [100, 100], [0, 100]],
        open_walls: [0, 1, 2, 3]
      };
      const result = resolveRoomCenter(room);
      expect(result.walls).toEqual([]);
    });

    it('memoizes results for same room object', () => {
      const room = {
        id: 'test',
        points: [[0, 0], [100, 0], [100, 50], [0, 50]]
      };
      const result1 = resolveRoomCenter(room);
      const result2 = resolveRoomCenter(room);
      // Should return exact same object reference (memoized)
      expect(result1).toBe(result2);
    });

    it('preserves all room properties', () => {
      const room = {
        id: 'living',
        name: 'Living Room',
        color: '#e2e8f0',
        points: [[0, 0], [400, 0], [400, 300], [0, 300]],
        customProp: 'test'
      };
      const result = resolveRoomCenter(room);
      expect(result.id).toBe('living');
      expect(result.name).toBe('Living Room');
      expect(result.color).toBe('#e2e8f0');
      expect(result.customProp).toBe('test');
    });
  });

  describe('resolveRooms', () => {
    it('resolves array of rooms', () => {
      const rooms = [
        { id: 'r1', points: [[0, 0], [100, 0], [100, 50], [0, 50]] },
        { id: 'r2', points: [[100, 0], [200, 0], [200, 50], [100, 50]] }
      ];
      const result = resolveRooms(rooms);
      expect(result).toHaveLength(2);
      expect(result[0].center).toEqual({ x: 50, z: 25 });
      expect(result[1].center).toEqual({ x: 150, z: 25 });
    });

    it('returns empty array for null', () => {
      expect(resolveRooms(null)).toEqual([]);
    });

    it('returns empty array for undefined', () => {
      expect(resolveRooms(undefined)).toEqual([]);
    });
  });

  describe('resolveConfig', () => {
    it('returns null for null config', () => {
      expect(resolveConfig(null)).toBeNull();
    });

    it('normalizes single-floor config to floors array', () => {
      const config = {
        floorplan: {
          rooms: [{ id: 'r1', points: [[0, 0], [100, 0], [100, 50], [0, 50]] }],
          doors: [{ x: 50, z: 0 }],
          windows: [{ x: 25, z: 0 }],
        },
        entities: [{ entity_id: 'light.test', room: 'r1', type: 'light' }]
      };
      const result = resolveConfig(config);
      expect(result.levels).toBe(1);
      expect(result.floors).toHaveLength(1);
      expect(result.floors[0].id).toBe(0);
      expect(result.floors[0].rooms).toHaveLength(1);
      expect(result.floors[0].doors).toHaveLength(1);
      expect(result.floors[0].windows).toHaveLength(1);
      expect(result.floors[0].entities).toHaveLength(1);
    });

    it('preserves multi-floor config structure', () => {
      const config = {
        floorplan: {
          floors: [
            {
              id: 0,
              name: 'Ground Floor',
              rooms: [{ id: 'r1', points: [[0, 0], [100, 0], [100, 50], [0, 50]] }]
            },
            {
              id: 1,
              name: 'First Floor',
              rooms: [{ id: 'r2', points: [[0, 0], [100, 0], [100, 50], [0, 50]] }]
            }
          ]
        },
        entities: []
      };
      const result = resolveConfig(config);
      expect(result.levels).toBe(2);
      expect(result.floors).toHaveLength(2);
      expect(result.floors[0].name).toBe('Ground Floor');
      expect(result.floors[1].name).toBe('First Floor');
    });

    it('generates floor IDs if not provided', () => {
      const config = {
        floorplan: {
          floors: [{ rooms: [] }, { rooms: [] }]
        },
        entities: []
      };
      const result = resolveConfig(config);
      expect(result.floors[0].id).toBe(0);
      expect(result.floors[1].id).toBe(1);
    });

    it('resolves rooms in each floor', () => {
      const config = {
        floorplan: {
          floors: [{
            rooms: [{ id: 'test', points: [[0, 0], [100, 0], [100, 50], [0, 50]] }]
          }]
        },
        entities: []
      };
      const result = resolveConfig(config);
      expect(result.floors[0].rooms[0].center).toEqual({ x: 50, z: 25 });
    });

    it('distributes multi-floor entities to the correct floor by room membership', () => {
      const config = {
        floorplan: {
          floors: [
            { id: 0, rooms: [{ id: 'r1', points: [[0,0],[100,0],[100,50],[0,50]] }] },
            { id: 1, rooms: [{ id: 'r2', points: [[0,0],[100,0],[100,50],[0,50]] }] }
          ]
        },
        entities: [
          { entity_id: 'light.floor0', room: 'r1', type: 'light' },
          { entity_id: 'light.floor1', room: 'r2', type: 'light' }
        ]
      };
      const result = resolveConfig(config);
      expect(result.floors[0].entities).toHaveLength(1);
      expect(result.floors[0].entities[0].entity_id).toBe('light.floor0');
      expect(result.floors[1].entities).toHaveLength(1);
      expect(result.floors[1].entities[0].entity_id).toBe('light.floor1');
    });
  });

  describe('getFloorConfig', () => {
    it('returns config for specific floor', () => {
      const config = {
        levels: 2,
        floors: [
          { id: 0, rooms: [{ id: 'r1' }], doors: [], windows: [], entities: [] },
          { id: 1, rooms: [{ id: 'r2' }], doors: [], windows: [], entities: [] }
        ]
      };
      const result = getFloorConfig(config, 1);
      expect(result.rooms).toEqual([{ id: 'r2' }]);
    });

    it('clamps floor index to valid range', () => {
      const config = {
        floors: [
          { id: 0, rooms: [{ id: 'r1' }], doors: [], windows: [], entities: [] },
          { id: 1, rooms: [{ id: 'r2' }], doors: [], windows: [], entities: [] }
        ]
      };
      const result = getFloorConfig(config, 99);
      expect(result.rooms).toEqual([{ id: 'r2' }]); // Should return last floor
    });

    it('returns original config if no floors', () => {
      const config = { rooms: [], doors: [] };
      const result = getFloorConfig(config, 0);
      expect(result).toBe(config);
    });
  });

  describe('getItemEntities', () => {
    it('returns entities array if present', () => {
      const item = { entities: ['sensor.door1', 'sensor.door2'] };
      expect(getItemEntities(item)).toEqual(['sensor.door1', 'sensor.door2']);
    });

    it('wraps legacy entity_id in array', () => {
      const item = { entity_id: 'sensor.door' };
      expect(getItemEntities(item)).toEqual(['sensor.door']);
    });

    it('returns empty array if no entities', () => {
      const item = { x: 100, z: 200 };
      expect(getItemEntities(item)).toEqual([]);
    });

    it('prefers entities over entity_id', () => {
      const item = {
        entities: ['sensor.new'],
        entity_id: 'sensor.old'
      };
      expect(getItemEntities(item)).toEqual(['sensor.new']);
    });
  });

  describe('resolveWindowConfig', () => {
    it('uses explicit w and h if provided', () => {
      const win = { w: 150, h: 120 };
      const result = resolveWindowConfig(win);
      expect(result.w).toBe(150);
      expect(result.h).toBe(120);
    });

    it('calculates width from width_percent', () => {
      const win = { width_percent: 50 };
      const result = resolveWindowConfig(win, 200, DIMENSIONS.WALL_HEIGHT);
      expect(result.w).toBe(100); // 50% of 200
    });

    it('calculates height from height_percent', () => {
      const win = { height_percent: 80 };
      const result = resolveWindowConfig(win, DIMENSIONS.DEFAULT_WALL_LENGTH, 250);
      expect(result.h).toBe(200); // 80% of 250
    });

    it('uses default dimensions if nothing specified', () => {
      const win = {};
      const result = resolveWindowConfig(win);
      expect(result.w).toBe(DIMENSIONS.WINDOW_WIDTH);
      expect(result.h).toBe(DIMENSIONS.WINDOW_HEIGHT);
    });

    it('uses default elevation if y not specified', () => {
      const win = {};
      const result = resolveWindowConfig(win);
      expect(result.y).toBe(DIMENSIONS.WINDOW_ELEVATION);
    });

    it('preserves explicit y value', () => {
      const win = { y: 60 };
      const result = resolveWindowConfig(win);
      expect(result.y).toBe(60);
    });

    it('resolves entities using getItemEntities', () => {
      const win = { entities: ['cover.window1', 'cover.window2'] };
      const result = resolveWindowConfig(win);
      expect(result.entities).toEqual(['cover.window1', 'cover.window2']);
    });

    it('prefers explicit w over width_percent', () => {
      const win = { w: 180, width_percent: 50 };
      const result = resolveWindowConfig(win, 200);
      expect(result.w).toBe(180);
    });
  });

  describe('resolveWindows', () => {
    it('resolves array of windows', () => {
      const windows = [
        { width_percent: 50, height_percent: 100 },
        { w: 150, h: 120 }
      ];
      const wallLengths = { 'wall1': 200 };
      const result = resolveWindows(windows, wallLengths);
      expect(result).toHaveLength(2);
    });

    it('returns empty array for null', () => {
      expect(resolveWindows(null)).toEqual([]);
    });
  });

  describe('resolveEntityPosition', () => {
    it('uses explicit coordinates if provided', () => {
      const entity = { entity_id: 'light.test', type: 'light', x: 250, z: 180, height_offset: 0.5 };
      const result = resolveEntityPosition(entity);
      expect(result.x).toBe(250);
      expect(result.z).toBe(180);
      expect(result.height_offset).toBe(0.5);
    });

    it('uses type defaults for light', () => {
      const entity = { entity_id: 'light.test', type: 'light' };
      const result = resolveEntityPosition(entity);
      expect(result.x).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.light.x);
      expect(result.z).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.light.z);
      expect(result.height_offset).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.light.height_offset);
    });

    it('keeps the light default height for legacy strip/spot, leaves tube/lamp to the 3D builder', () => {
      const def = DIMENSIONS.ENTITY_POSITION_DEFAULTS.light.height_offset;
      expect(resolveEntityPosition({ entity_id: 'light.s', type: 'light', light_type: 'strip' }).height_offset).toBe(def);
      expect(resolveEntityPosition({ entity_id: 'light.p', type: 'light', light_type: 'spot' }).height_offset).toBe(def);
      expect(resolveEntityPosition({ entity_id: 'light.t', type: 'light', light_type: 'tube' }).height_offset).toBeUndefined();
    });

    it('uses type defaults for sensor', () => {
      const entity = { entity_id: 'sensor.temp', type: 'sensor' };
      const result = resolveEntityPosition(entity);
      expect(result.x).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.sensor.x);
      expect(result.z).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.sensor.z);
    });

    it('uses type defaults for camera', () => {
      const entity = { entity_id: 'camera.front', type: 'camera' };
      const result = resolveEntityPosition(entity);
      expect(result.x).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.camera.x);
      expect(result.height_offset).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.camera.height_offset);
    });

    it('uses type defaults for switch', () => {
      const entity = { entity_id: 'switch.plug', type: 'switch' };
      const result = resolveEntityPosition(entity);
      expect(result.x).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.switch.x);
    });

    it('handles unknown type gracefully', () => {
      const entity = { entity_id: 'unknown.test', type: 'unknown' };
      const result = resolveEntityPosition(entity);
      // Should use undefined defaults (explicit checks needed)
      expect(result.x).toBeUndefined();
      expect(result.z).toBeUndefined();
    });

    it('mixes explicit and default values', () => {
      const entity = {
        entity_id: 'light.custom',
        type: 'light',
        x: 300,
        // z and height_offset should use defaults
      };
      const result = resolveEntityPosition(entity);
      expect(result.x).toBe(300);
      expect(result.z).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.light.z);
      expect(result.height_offset).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.light.height_offset);
    });

    it('preserves all entity properties', () => {
      const entity = {
        entity_id: 'light.test',
        type: 'light',
        room: 'living',
        light_type: 'bulb',
        customProp: 'value'
      };
      const result = resolveEntityPosition(entity);
      expect(result.room).toBe('living');
      expect(result.light_type).toBe('bulb');
      expect(result.customProp).toBe('value');
    });
  });

   describe('resolveEntities', () => {
     it('resolves array of entities', () => {
       const entities = [
         { entity_id: 'light.1', type: 'light' },
         { entity_id: 'sensor.1', type: 'sensor', x: 200 }
       ];
       const result = resolveEntities(entities);
       expect(result).toHaveLength(2);
       expect(result[0].x).toBe(DIMENSIONS.ENTITY_POSITION_DEFAULTS.light.x);
       expect(result[1].x).toBe(200);
     });

     it('returns empty array for null', () => {
       expect(resolveEntities(null)).toEqual([]);
     });

     it('returns empty array for undefined', () => {
       expect(resolveEntities(undefined)).toEqual([]);
     });
   });

   describe('resolveDoors', () => {
     it('applies door_type default to single when missing', () => {
       const doors = [{ x: 100, z: 200 }];
       const result = resolveDoors(doors);
       expect(result[0].door_type).toBe('single');
     });

     it('preserves door_type when specified as double', () => {
       const doors = [{ x: 100, z: 200, door_type: 'double' }];
       const result = resolveDoors(doors);
       expect(result[0].door_type).toBe('double');
     });

     it('applies width and height defaults', () => {
       const doors = [{ x: 100, z: 200 }];
       const result = resolveDoors(doors);
       expect(result[0].w).toBe(DIMENSIONS.DOOR_WIDTH);
       expect(result[0].h).toBe(DIMENSIONS.DOOR_HEIGHT);
     });

     it('applies swing default to in', () => {
       const doors = [{ x: 100, z: 200 }];
       const result = resolveDoors(doors);
       expect(result[0].swing).toBe('in');
     });
   });

   describe('resolveWindowConfig with window_type', () => {
     it('applies window_type default to standard when missing', () => {
       const win = { x: 100, z: 100 };
       const result = resolveWindowConfig(win);
       expect(result.window_type).toBe('standard');
     });

     it('preserves window_type when specified as french', () => {
       const win = { x: 100, z: 100, window_type: 'french' };
       const result = resolveWindowConfig(win);
       expect(result.window_type).toBe('french');
     });

     it('sets y to 0 for french windows when not specified', () => {
       const win = { x: 100, z: 100, window_type: 'french' };
       const result = resolveWindowConfig(win);
       expect(result.y).toBe(0);
     });

     it('sets h to DOOR_HEIGHT for french windows when not specified', () => {
       const win = { x: 100, z: 100, window_type: 'french' };
       const result = resolveWindowConfig(win);
       expect(result.h).toBe(DIMENSIONS.DOOR_HEIGHT);
     });

     it('respects explicit y for french windows', () => {
       const win = { x: 100, z: 100, window_type: 'french', y: 50 };
       const result = resolveWindowConfig(win);
       expect(result.y).toBe(50);
     });

     it('respects explicit h for french windows', () => {
       const win = { x: 100, z: 100, window_type: 'french', h: 180 };
       const result = resolveWindowConfig(win);
       expect(result.h).toBe(180);
     });
   });
 });
