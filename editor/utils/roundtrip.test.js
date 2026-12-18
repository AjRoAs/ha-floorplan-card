import { describe, it, expect } from 'vitest';
import { configToYaml } from './yaml-serializer.js';
import { yamlToConfig } from './yaml-parser.js';
import { resolveConfig } from '../../src/utils/configResolver.js';
import * as jsYaml from 'js-yaml';

/** Run full roundtrip: editor config → YAML → parsed config */
function roundtrip(config) {
  const yamlStr = configToYaml(config);
  const { config: parsed, errors } = yamlToConfig(yamlStr);
  return { yamlStr, parsed, errors };
}

describe('Roundtrip: configToYaml → yamlToConfig', () => {
  it('keeps editor-only locked/group metadata on every element kind', () => {
    const config = {
      title: 'T', north_offset: 0,
      rooms: [{ id: 'r', points: [[0, 0], [300, 0], [300, 300], [0, 300]], open_walls: [], locked: true }],
      doors: [{ x: 0, z: 100, w: 90, rot: 90, group: 'g1' }],
      windows: [],
      entities: [{ entity_id: 'light.a', type: 'light', room: 'r', x: 50, z: 50, locked: true, group: 'g1' }],
      aesthetics: [{ id: 'sofa', type: 'sofa', room: 'r', x: 10, z: 10, w: 200, d: 90, group: 'g1' }],
    };
    const { parsed, errors } = roundtrip(config);
    expect(errors).toEqual([]);
    expect(parsed.rooms[0].locked).toBe(true);
    expect(parsed.doors[0].group).toBe('g1');
    expect(parsed.entities[0]).toMatchObject({ locked: true, group: 'g1' });
    expect(parsed.aesthetics[0].group).toBe('g1');
    expect(parsed.entities[0]._extra).toBeUndefined();
  });

  // ── Basic roundtrip (single floor) ──────────────────────────────────

  describe('single-floor basics', () => {
    it('rooms preserve id, name, color, points', () => {
      const config = {
        title: 'Test', north_offset: 0,
        rooms: [
          { id: 'living', name: 'Living Room', color: '#aabbcc',
            points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] }
        ],
        doors: [], windows: [], entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.rooms).toHaveLength(1);
      const room = parsed.rooms[0];
      expect(room.id).toBe('living');
      expect(room.name).toBe('Living Room');
      expect(room.color).toBe('#aabbcc');
      expect(room.points).toEqual([[0, 0], [400, 0], [400, 300], [0, 300]]);
    });

    it('doors preserve x, z, w, h, rot and non-default swing', () => {
      const config = {
        title: 'Test', north_offset: 0, rooms: [],
        doors: [{ x: 200, z: 100, w: 100, h: 220, rot: 90, swing: 'out', entities: [] }],
        windows: [], entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.doors).toHaveLength(1);
      const door = parsed.doors[0];
      expect(door.x).toBe(200);
      expect(door.z).toBe(100);
      expect(door.w).toBe(100);
      expect(door.h).toBe(220);
      expect(door.rot).toBe(90);
      expect(door.swing).toBe('out');
    });

    it('windows preserve x, z, w, h, rot, y', () => {
      const config = {
        title: 'Test', north_offset: 0, rooms: [], doors: [],
        windows: [{ x: 300, z: 50, w: 180, h: 140, rot: 0, y: 100, entities: [] }],
        entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.windows).toHaveLength(1);
      const win = parsed.windows[0];
      expect(win.x).toBe(300);
      expect(win.z).toBe(50);
      expect(win.w).toBe(180);
      expect(win.h).toBe(140);
      expect(win.rot).toBe(0);
      expect(win.y).toBe(100);
    });

    it('entities preserve entity_id, room, type, x, z, height_offset', () => {
      const config = {
        title: 'Test', north_offset: 0,
        rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0',
          points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] }],
        doors: [], windows: [],
        entities: [{ entity_id: 'light.main', room: 'living', type: 'light',
          x: 200, z: 150, height_offset: 0.9 }]
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.entities).toHaveLength(1);
      const ent = parsed.entities[0];
      expect(ent.entity_id).toBe('light.main');
      expect(ent.room).toBe('living');
      expect(ent.type).toBe('light');
      expect(ent.x).toBe(200);
      expect(ent.z).toBe(150);
      expect(ent.height_offset).toBe(0.9);
    });

    it('open_walls preserve wall indices', () => {
      const config = {
        title: 'Test', north_offset: 0,
        rooms: [{ id: 'terrace', name: 'Terrace', color: '#dbeafe',
          points: [[0, 0], [300, 0], [300, 200], [0, 200]], open_walls: [0, 2] }],
        doors: [], windows: [], entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.rooms[0].open_walls).toEqual([0, 2]);
    });
  });

  // ── Multi-floor roundtrip ──────────────────────────────────────────

  describe('multi-floor', () => {
    it('2-floor config preserves floor names, elevation, height', () => {
      const config = {
        title: 'Two Story', north_offset: 0,
        floors: [
          { id: 0, name: 'Ground', elevation: 0, height: 300,
            rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0',
              points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] }],
            doors: [], windows: [], entities: [] },
          { id: 1, name: 'First Floor', elevation: 300, height: 280,
            rooms: [{ id: 'bedroom', name: 'Bedroom', color: '#fecaca',
              points: [[0, 0], [350, 0], [350, 250], [0, 250]], open_walls: [] }],
            doors: [], windows: [], entities: [] }
        ],
        rooms: [], doors: [], windows: [], entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.floors).toHaveLength(2);
      expect(parsed.floors[0].name).toBe('Ground');
      expect(parsed.floors[0].elevation).toBe(0);
      expect(parsed.floors[0].height).toBe(300);
      expect(parsed.floors[1].name).toBe('First Floor');
      expect(parsed.floors[1].elevation).toBe(300);
      expect(parsed.floors[1].height).toBe(280);
    });

    it('floor-specific rooms, doors, windows survive roundtrip', () => {
      const config = {
        title: 'Rich', north_offset: 45,
        floors: [
          { id: 0, name: 'Ground', elevation: 0, height: 300,
            rooms: [{ id: 'hall', name: 'Hall', color: '#e2e8f0',
              points: [[0, 0], [500, 0], [500, 400], [0, 400]], open_walls: [] }],
            doors: [{ x: 250, z: 0, w: 90, h: 210, rot: 0, swing: 'in', entities: [] }],
            windows: [{ x: 0, z: 200, w: 150, h: 120, y: 90, rot: 90, entities: [] }],
            entities: [] },
          { id: 1, name: 'Upper', elevation: 300, height: 300,
            rooms: [{ id: 'loft', name: 'Loft', color: '#fef3c7',
              points: [[0, 0], [500, 0], [500, 400], [0, 400]], open_walls: [1] }],
            doors: [{ x: 100, z: 400, w: 80, h: 200, rot: 180, swing: 'out', entities: [] }],
            windows: [],
            entities: [] }
        ],
        rooms: [], doors: [], windows: [], entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);

      // Floor 0
      expect(parsed.floors[0].rooms).toHaveLength(1);
      expect(parsed.floors[0].rooms[0].id).toBe('hall');
      expect(parsed.floors[0].doors).toHaveLength(1);
      expect(parsed.floors[0].doors[0].x).toBe(250);
      expect(parsed.floors[0].windows).toHaveLength(1);
      expect(parsed.floors[0].windows[0].w).toBe(150);

      // Floor 1
      expect(parsed.floors[1].rooms).toHaveLength(1);
      expect(parsed.floors[1].rooms[0].id).toBe('loft');
      expect(parsed.floors[1].rooms[0].open_walls).toEqual([1]);
      expect(parsed.floors[1].doors).toHaveLength(1);
      expect(parsed.floors[1].doors[0].swing).toBe('out');
      expect(parsed.floors[1].windows).toHaveLength(0);
    });

    it('entities from multiple floors are collected and distributed correctly', () => {
      const config = {
        title: 'Multi', north_offset: 0,
        floors: [
          { id: 0, name: 'Ground', elevation: 0, height: 300,
            rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0',
              points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] }],
            doors: [], windows: [],
            entities: [
              { entity_id: 'light.living', room: 'living', type: 'light', x: 200, z: 150, height_offset: 0.8 }
            ] },
          { id: 1, name: 'Upper', elevation: 300, height: 300,
            rooms: [{ id: 'bedroom', name: 'Bedroom', color: '#fecaca',
              points: [[0, 0], [350, 0], [350, 250], [0, 250]], open_walls: [] }],
            doors: [], windows: [],
            entities: [
              { entity_id: 'light.bedroom', room: 'bedroom', type: 'light', x: 175, z: 125, height_offset: 0.8 },
              { entity_id: 'sensor.temp_bed', room: 'bedroom', type: 'sensor', x: 50, z: 50, height_offset: 0.5 }
            ] }
        ],
        rooms: [], doors: [], windows: [], entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);

      // Entities distributed back to correct floors by room membership
      expect(parsed.floors[0].entities).toHaveLength(1);
      expect(parsed.floors[0].entities[0].entity_id).toBe('light.living');
      expect(parsed.floors[1].entities).toHaveLength(2);
      expect(parsed.floors[1].entities.map(e => e.entity_id)).toContain('light.bedroom');
      expect(parsed.floors[1].entities.map(e => e.entity_id)).toContain('sensor.temp_bed');
    });
  });

  // ── Edge cases ─────────────────────────────────────────────────────

  describe('edge cases', () => {
    it('empty config roundtrip produces empty arrays', () => {
      const config = {
        title: '', north_offset: 0,
        rooms: [], doors: [], windows: [], entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.rooms).toEqual([]);
      expect(parsed.doors).toEqual([]);
      expect(parsed.windows).toEqual([]);
      expect(parsed.entities).toEqual([]);
    });

    it('scale_factor != 1 scales coordinates correctly', () => {
      const config = {
        title: 'Scaled', north_offset: 0, scale_factor: 2,
        rooms: [{ id: 'r1', name: 'Room', color: '#e2e8f0',
          points: [[100, 100], [200, 100], [200, 200], [100, 200]], open_walls: [] }],
        doors: [{ x: 150, z: 100, w: 45, h: 105, rot: 0, swing: 'out', entities: [] }],
        windows: [{ x: 100, z: 150, w: 75, h: 60, y: 45, rot: 90, entities: [] }],
        entities: [{ entity_id: 'light.r1', room: 'r1', type: 'light', x: 50, z: 50, height_offset: 0.8 }]
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);

      // Coordinates are doubled by scale_factor=2; parser does NOT un-scale
      expect(parsed.rooms[0].points).toEqual([[200, 200], [400, 200], [400, 400], [200, 400]]);
      expect(parsed.doors[0].x).toBe(300);
      expect(parsed.doors[0].w).toBe(90);
      expect(parsed.windows[0].x).toBe(200);
      expect(parsed.windows[0].w).toBe(150);
      expect(parsed.windows[0].y).toBe(90);
      expect(parsed.entities[0].x).toBe(100);
      expect(parsed.entities[0].z).toBe(100);
    });

    it('french windows preserve window_type and dimensions', () => {
      const config = {
        title: 'Test', north_offset: 0, rooms: [], doors: [],
        windows: [{ x: 100, z: 50, w: 120, h: 210, rot: 0, y: 10,
          window_type: 'french', entities: [] }],
        entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      const win = parsed.windows[0];
      expect(win.window_type).toBe('french');
      expect(win.h).toBe(210);
      expect(win.y).toBe(10);
      expect(win.w).toBe(120);
    });

    it('door types double and sliding survive roundtrip', () => {
      const config = {
        title: 'Test', north_offset: 0, rooms: [],
        doors: [
          { x: 100, z: 0, w: 180, h: 210, rot: 0, swing: 'in', door_type: 'double', entities: [] },
          { x: 300, z: 0, w: 120, h: 210, rot: 0, swing: 'in', door_type: 'sliding', entities: [] }
        ],
        windows: [], entities: []
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.doors[0].door_type).toBe('double');
      expect(parsed.doors[1].door_type).toBe('sliding');
    });

    it('camera-specific fields survive roundtrip (fov, fov_range, target_offset)', () => {
      const config = {
        title: 'Test', north_offset: 0,
        rooms: [{ id: 'living', name: 'Living', color: '#e2e8f0',
          points: [[0, 0], [800, 0], [800, 600], [0, 600]], open_walls: [] }],
        doors: [], windows: [],
        entities: [{
          entity_id: 'camera.backyard', room: 'living', type: 'camera',
          x: 400, z: 300, height_offset: 0.9,
          fov: 60, fov_range: 500, target_offset: { x: 200, z: -100 }
        }]
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      const cam = parsed.entities[0];
      expect(cam.entity_id).toBe('camera.backyard');
      expect(cam.type).toBe('camera');
      expect(cam.fov).toBe(60);
      expect(cam.fov_range).toBe(500);
      expect(cam.target_offset).toEqual({ x: 200, z: -100 });
    });

    it('light-specific fields survive roundtrip (spot with length/rot, strip)', () => {
      const config = {
        title: 'Test', north_offset: 0,
        rooms: [{ id: 'kitchen', name: 'Kitchen', color: '#fef3c7',
          points: [[0, 0], [300, 0], [300, 300], [0, 300]], open_walls: [] }],
        doors: [], windows: [],
        entities: [
          { entity_id: 'light.spot1', room: 'kitchen', type: 'light',
            light_type: 'spot', x: 150, z: 150, height_offset: 0.9,
            rot: 45, length: 80 },
          { entity_id: 'light.strip1', room: 'kitchen', type: 'light',
            light_type: 'strip', x: 50, z: 10, height_offset: 0.95,
            length: 200, rot: 0 }
        ]
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);

      const spot = parsed.entities.find(e => e.entity_id === 'light.spot1');
      expect(spot.light_type).toBe('spot');
      expect(spot.rot).toBe(45);
      expect(spot.length).toBe(80);

      const strip = parsed.entities.find(e => e.entity_id === 'light.strip1');
      expect(strip.light_type).toBe('strip');
      expect(strip.length).toBe(200);
      expect(strip.rot).toBe(0);
    });

    it('entity with height_offset=0 preserves falsy value', () => {
      const config = {
        title: 'Test', north_offset: 0,
        rooms: [{ id: 'r1', name: 'Room', color: '#e2e8f0',
          points: [[0, 0], [100, 0], [100, 100], [0, 100]], open_walls: [] }],
        doors: [], windows: [],
        entities: [{ entity_id: 'switch.floor', room: 'r1', type: 'switch',
          x: 50, z: 50, height_offset: 0 }]
      };
      const { parsed, errors } = roundtrip(config);
      expect(errors).toEqual([]);
      expect(parsed.entities[0].height_offset).toBe(0);
    });
  });

  // ── Idempotency ────────────────────────────────────────────────────

  describe('idempotency', () => {
    it('single-floor: parse → serialize → parse produces same config', () => {
      const original = {
        title: 'Idempotent', north_offset: 90,
        rooms: [
          { id: 'living', name: 'Living', color: '#e2e8f0',
            points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] },
          { id: 'terrace', name: 'Terrace', color: '#dbeafe',
            points: [[400, 0], [600, 0], [600, 300], [400, 300]], open_walls: [1, 3] }
        ],
        doors: [{ x: 400, z: 150, w: 90, h: 210, rot: 90, swing: 'out', door_type: 'double', entities: ['binary_sensor.main'] }],
        windows: [{ x: 200, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }],
        entities: [
          { entity_id: 'light.living', room: 'living', type: 'light', x: 200, z: 150, height_offset: 0.8 },
          { entity_id: 'sensor.temp', room: 'living', type: 'sensor', x: 50, z: 50, height_offset: 0.5 }
        ]
      };

      // First roundtrip: normalize through serialize → parse
      const { parsed: config1, errors: errors1 } = roundtrip(original);
      expect(errors1).toEqual([]);

      // Second roundtrip from the parsed config
      const yaml2 = configToYaml(config1);
      const { config: config2, errors: errors2 } = yamlToConfig(yaml2);
      expect(errors2).toEqual([]);

      // After one roundtrip, all defaults are applied;
      // second roundtrip should produce identical structure
      expect(config2.title).toBe(config1.title);
      expect(config2.north_offset).toBe(config1.north_offset);
      expect(config2.rooms).toEqual(config1.rooms);
      expect(config2.doors).toEqual(config1.doors);
      expect(config2.windows).toEqual(config1.windows);
      expect(config2.entities).toEqual(config1.entities);
    });

    it('multi-floor: parse → serialize → parse produces same config', () => {
      const original = {
        title: 'Multi Idempotent', north_offset: 0,
        floors: [
          { id: 0, name: 'Ground', elevation: 0, height: 300,
            rooms: [{ id: 'hall', name: 'Hall', color: '#e2e8f0',
              points: [[0, 0], [500, 0], [500, 400], [0, 400]], open_walls: [] }],
            doors: [{ x: 250, z: 0, w: 90, h: 210, rot: 0, swing: 'in', entities: [] }],
            windows: [], entities: [
              { entity_id: 'light.hall', room: 'hall', type: 'light', x: 250, z: 200, height_offset: 0.8 }
            ] },
          { id: 1, name: 'Upper', elevation: 300, height: 280,
            rooms: [{ id: 'bed', name: 'Bedroom', color: '#fecaca',
              points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] }],
            doors: [], windows: [{ x: 200, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }],
            entities: [
              { entity_id: 'light.bed', room: 'bed', type: 'light', x: 200, z: 150, height_offset: 0.8 }
            ] }
        ],
        rooms: [], doors: [], windows: [], entities: []
      };

      const { parsed: config1, errors: errors1 } = roundtrip(original);
      expect(errors1).toEqual([]);

      const yaml2 = configToYaml(config1);
      const { config: config2, errors: errors2 } = yamlToConfig(yaml2);
      expect(errors2).toEqual([]);

      expect(config2.floors).toHaveLength(2);
      expect(config2.floors[0].rooms).toEqual(config1.floors[0].rooms);
      expect(config2.floors[0].doors).toEqual(config1.floors[0].doors);
      expect(config2.floors[0].entities).toEqual(config1.floors[0].entities);
      expect(config2.floors[1].rooms).toEqual(config1.floors[1].rooms);
      expect(config2.floors[1].windows).toEqual(config1.floors[1].windows);
      expect(config2.floors[1].entities).toEqual(config1.floors[1].entities);
    });
  });

  // ── Full card pipeline ─────────────────────────────────────────────

  describe('full card pipeline with resolveConfig', () => {
    it('serializer output feeds correctly into card resolveConfig', () => {
      const editorConfig = {
        title: 'Pipeline', north_offset: 45,
        rooms: [{ id: 'living', name: 'Living Room', color: '#e2e8f0',
          points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [2] }],
        doors: [{ x: 400, z: 150, w: 90, h: 210, rot: 90, swing: 'in', entities: [] }],
        windows: [{ x: 200, z: 0, w: 150, h: 120, y: 90, rot: 0, entities: [] }],
        entities: [
          { entity_id: 'light.living', room: 'living', type: 'light', x: 200, z: 150, height_offset: 0.8 },
          { entity_id: 'camera.front', room: 'living', type: 'camera', x: 50, z: 50, height_offset: 0.9,
            fov: 60, target_offset: { x: 100, z: 100 } }
        ]
      };

      // Editor → YAML → raw card config → resolveConfig
      const yamlStr = configToYaml(editorConfig);
      const rawCardConfig = jsYaml.load(yamlStr);
      const resolved = resolveConfig(rawCardConfig);

      expect(resolved.levels).toBe(1);
      expect(resolved.floors).toHaveLength(1);

      const floor = resolved.floors[0];
      expect(floor.rooms).toHaveLength(1);
      expect(floor.rooms[0].id).toBe('living');
      // resolveConfig calculates center from points
      expect(floor.rooms[0].center).toEqual({ x: 200, z: 150 });
      // resolveConfig computes wall indices from open_walls
      expect(floor.rooms[0].walls).toEqual([0, 1, 3]); // segment 2 is open

      expect(floor.doors).toHaveLength(1);
      expect(floor.doors[0].w).toBe(90);

      expect(floor.windows).toHaveLength(1);
      expect(floor.windows[0].y).toBe(90);

      expect(floor.entities).toHaveLength(2);
      const light = floor.entities.find(e => e.entity_id === 'light.living');
      expect(light.x).toBe(200);
      expect(light.z).toBe(150);
      const cam = floor.entities.find(e => e.entity_id === 'camera.front');
      expect(cam.fov).toBe(60);
      expect(cam.target_offset).toEqual({ x: 100, z: 100 });
    });

    it('multi-floor serializer output feeds into resolveConfig with entity distribution', () => {
      const editorConfig = {
        title: 'Multi Pipeline', north_offset: 0,
        floors: [
          { id: 0, name: 'Ground', elevation: 0, height: 300,
            rooms: [{ id: 'kitchen', name: 'Kitchen', color: '#fef3c7',
              points: [[0, 0], [300, 0], [300, 300], [0, 300]], open_walls: [] }],
            doors: [], windows: [],
            entities: [{ entity_id: 'light.kitchen', room: 'kitchen', type: 'light',
              x: 150, z: 150, height_offset: 0.8 }] },
          { id: 1, name: 'Upper', elevation: 300, height: 300,
            rooms: [{ id: 'office', name: 'Office', color: '#dbeafe',
              points: [[0, 0], [250, 0], [250, 200], [0, 200]], open_walls: [] }],
            doors: [], windows: [],
            entities: [{ entity_id: 'sensor.temp_office', room: 'office', type: 'sensor',
              x: 50, z: 50, height_offset: 0.5 }] }
        ],
        rooms: [], doors: [], windows: [], entities: []
      };

      const yamlStr = configToYaml(editorConfig);
      const rawCardConfig = jsYaml.load(yamlStr);
      const resolved = resolveConfig(rawCardConfig);

      expect(resolved.levels).toBe(2);
      expect(resolved.floors).toHaveLength(2);

      // Entities distributed to correct floors by room membership
      expect(resolved.floors[0].entities).toHaveLength(1);
      expect(resolved.floors[0].entities[0].entity_id).toBe('light.kitchen');
      expect(resolved.floors[1].entities).toHaveLength(1);
      expect(resolved.floors[1].entities[0].entity_id).toBe('sensor.temp_office');

      // Floor metadata preserved
      expect(resolved.floors[0].name).toBe('Ground');
      expect(resolved.floors[1].elevation).toBe(300);
    });
  });
});
