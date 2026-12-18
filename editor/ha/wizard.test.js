import { describe, it, expect } from 'vitest';
import { matchRoomsToAreas, placeAreaEntities, roomsAtPoint } from './wizard.js';
import { pointInPolygon } from '../../src/utils/polygon.js';

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

describe('matchRoomsToAreas', () => {
  const areas = [
    { area_id: 'salon', name: 'Salón' },
    { area_id: 'kitchen', name: 'Kitchen' },
    { area_id: 'office', name: 'Office' },
  ];

  it('matches by accent/case-insensitive name or id, skipping rooms that already have an area', () => {
    const rooms = [
      { id: 'r1', name: 'salon' },
      { id: 'kitchen', name: 'Cocina' },
      { id: 'r3', name: 'Office', area_id: 'office' },
      { id: 'r4', name: 'Garage' },
    ];
    expect(matchRoomsToAreas(rooms, areas)).toEqual({ r1: 'salon', kitchen: 'kitchen' });
  });

  it('assigns each area once', () => {
    const rooms = [{ id: 'a', name: 'Kitchen' }, { id: 'b', name: 'kitchen' }];
    expect(matchRoomsToAreas(rooms, areas)).toEqual({ a: 'kitchen' });
  });
});

describe('placeAreaEntities', () => {
  // L-shaped room: centroid of the vertices falls outside
  const room = { id: 'L', points: [[0, 0], [600, 0], [600, 200], [200, 200], [200, 600], [0, 600]] };

  it('places only missing entities, inside the polygon and apart from each other and existing ones', () => {
    const existing = [{ entity_id: 'light.old', room: 'L', x: 100, z: 100 }];
    const candidates = [
      { entity_id: 'light.old', type: 'light' },
      { entity_id: 'light.a', type: 'light' },
      { entity_id: 'camera.b', type: 'camera' },
      { entity_id: 'climate.c', type: 'climate' },
    ];
    const added = placeAreaEntities(room, existing, candidates, new Set(['light.old']));
    expect(added.map((e) => e.entity_id)).toEqual(['light.a', 'camera.b', 'climate.c']);
    expect(added[1]).toMatchObject({ room: 'L', type: 'camera' });

    const all = [...existing, ...added];
    for (const e of added) expect(pointInPolygon(e.x, e.z, room.points)).toBe(true);
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        expect(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z)).toBeGreaterThan(100);
      }
    }
  });

  it('is deterministic and returns [] when nothing is missing', () => {
    const c = [{ entity_id: 'light.a', type: 'light' }, { entity_id: 'light.b', type: 'light' }];
    expect(placeAreaEntities(room, [], c, new Set())).toEqual(placeAreaEntities(room, [], c, new Set()));
    expect(placeAreaEntities(room, [], c, new Set(['light.a', 'light.b']))).toEqual([]);
  });

  it('uses room-relative coordinates', () => {
    const shifted = { id: 's', points: rect(1000, 500, 1400, 800) };
    const [e] = placeAreaEntities(shifted, [], [{ entity_id: 'light.x', type: 'light' }], new Set());
    expect(e).toMatchObject({ x: 200, z: 150 });
  });
});

describe('roomsAtPoint', () => {
  it('returns both rooms sharing the wall an opening sits on', () => {
    const rooms = [{ id: 'a', points: rect(0, 0, 300, 300) }, { id: 'b', points: rect(300, 0, 600, 300) },
      { id: 'c', points: rect(0, 300, 300, 600) }];
    expect(roomsAtPoint(rooms, 300, 150).map((r) => r.id)).toEqual(['a', 'b']);
  });
});
