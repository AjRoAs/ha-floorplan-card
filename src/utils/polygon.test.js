import { describe, it, expect } from 'vitest';
import {
  pointInPolygon,
  distanceToEdges,
  poleOfInaccessibility,
  interiorCenter,
  distributePointsInPolygon,
} from './polygon.js';
import { resolveConfig } from './configResolver.js';
import { resolveEntityWorldPosition } from './floorplanLogic.js';

const square = [[0, 0], [400, 0], [400, 300], [0, 300]];
// U-shaped room: vertex mean (≈200, 150) sits in the notch, outside the polygon
const uRoom = [[0, 0], [400, 0], [400, 300], [300, 300], [300, 100], [100, 100], [100, 300], [0, 300]];

describe('pointInPolygon', () => {
  it('detects inside/outside for convex and concave rooms', () => {
    expect(pointInPolygon(200, 150, square)).toBe(true);
    expect(pointInPolygon(500, 150, square)).toBe(false);
    expect(pointInPolygon(200, 200, uRoom)).toBe(false); // notch
    expect(pointInPolygon(50, 250, uRoom)).toBe(true); // left leg
  });
});

describe('interior centre', () => {
  it('keeps the vertex mean for convex rooms (old configs unchanged)', () => {
    expect(interiorCenter(square)).toEqual({ x: 200, z: 150 });
  });

  it('falls back to an interior point when the mean is outside (U room)', () => {
    const c = interiorCenter(uRoom);
    expect(pointInPolygon(c.x, c.z, uRoom)).toBe(true);
    const pole = poleOfInaccessibility(uRoom);
    expect(distanceToEdges(pole.x, pole.z, uRoom)).toBeGreaterThan(40);
  });
});

describe('distributePointsInPolygon', () => {
  it('returns N distinct interior points, first at the seed', () => {
    const pts = distributePointsInPolygon(square, 5, { x: 200, z: 150 });
    expect(pts).toHaveLength(5);
    expect(pts[0]).toEqual({ x: 200, z: 150 });
    pts.forEach((p) => expect(pointInPolygon(p.x, p.z, square)).toBe(true));
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        expect(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z)).toBeGreaterThan(60);
      }
    }
  });

  it('keeps points inside concave rooms and away from walls', () => {
    const pts = distributePointsInPolygon(uRoom, 4, interiorCenter(uRoom));
    pts.forEach((p) => {
      expect(pointInPolygon(p.x, p.z, uRoom)).toBe(true);
      expect(distanceToEdges(p.x, p.z, uRoom)).toBeGreaterThan(10);
    });
  });

  it('is deterministic', () => {
    expect(distributePointsInPolygon(uRoom, 6)).toEqual(distributePointsInPolygon(uRoom, 6));
  });
});

describe('auto-positioning in resolveConfig', () => {
  const config = {
    floorplan: { rooms: [{ id: 'living', name: 'Living', points: square }] },
    entities: [
      { entity_id: 'light.a', type: 'light', room: 'living' },
      { entity_id: 'light.b', type: 'light', room: 'living' },
      { entity_id: 'sensor.t', type: 'sensor', room: 'living' },
      { entity_id: 'light.fixed', type: 'light', room: 'living', x: 10, z: 20 },
    ],
  };

  const worldPositions = (cfg) => {
    const floor = resolveConfig(cfg).floors[0];
    const roomMap = new Map(floor.rooms.map((r) => [r.id, r]));
    return floor.entities.map((e) => resolveEntityWorldPosition(e, roomMap));
  };

  it('spreads entities without x/z instead of stacking them on the centre', () => {
    const [a, b, t] = worldPositions(config);
    const keys = new Set([a, b, t].map((p) => `${p.x},${p.z}`));
    expect(keys.size).toBe(3);
    expect([a.x, a.z]).toEqual([200, 150]); // first keeps the room centre
  });

  it('leaves explicit x/z untouched (relative to room min bounds)', () => {
    const fixed = worldPositions(config)[3];
    expect([fixed.x, fixed.z]).toEqual([10, 20]);
  });

  it('is deterministic across resolves and does not leak into serialised entities', () => {
    expect(worldPositions(config)).toEqual(worldPositions(config));
    const ent = resolveConfig(config).floors[0].entities[0];
    expect(Object.keys(ent)).not.toContain('_autoPos');
    expect(JSON.stringify(ent)).not.toContain('_autoPos');
  });
});
