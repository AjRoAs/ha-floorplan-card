import { describe, it, expect } from 'vitest';
import { pointInPolygon, findContainingRoom } from './geometry.js';

describe('pointInPolygon', () => {
  const square = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const triangle = [[0, 0], [100, 0], [50, 100]];
  const concave = [[0, 0], [100, 0], [100, 50], [50, 50], [50, 100], [0, 100]];

  it('should return true for point inside square', () => {
    expect(pointInPolygon({ x: 50, y: 50 }, square)).toBe(true);
    expect(pointInPolygon({ x: 10, y: 10 }, square)).toBe(true);
    expect(pointInPolygon({ x: 90, y: 90 }, square)).toBe(true);
  });

  it('should return false for point outside square', () => {
    expect(pointInPolygon({ x: -10, y: 50 }, square)).toBe(false);
    expect(pointInPolygon({ x: 110, y: 50 }, square)).toBe(false);
    expect(pointInPolygon({ x: 50, y: -10 }, square)).toBe(false);
    expect(pointInPolygon({ x: 50, y: 110 }, square)).toBe(false);
  });

  it('should handle points on boundary (edge case varies by implementation)', () => {
    // Ray-casting edge behavior can vary; document current behavior
    const onEdge = pointInPolygon({ x: 0, y: 50 }, square);
    expect(typeof onEdge).toBe('boolean'); // Just verify it returns a boolean
  });

  it('should return true for point inside triangle', () => {
    expect(pointInPolygon({ x: 50, y: 30 }, triangle)).toBe(true);
    expect(pointInPolygon({ x: 60, y: 40 }, triangle)).toBe(true);
  });

  it('should return false for point outside triangle', () => {
    expect(pointInPolygon({ x: 10, y: 90 }, triangle)).toBe(false);
    expect(pointInPolygon({ x: 90, y: 90 }, triangle)).toBe(false);
    expect(pointInPolygon({ x: 50, y: -10 }, triangle)).toBe(false);
  });

  it('should handle concave polygons correctly', () => {
    // Concave L-shape: [[0,0], [100,0], [100,50], [50,50], [50,100], [0,100]]
    // Bottom-left area is inside
    expect(pointInPolygon({ x: 25, y: 25 }, concave)).toBe(true);
    // Top-right notch area is outside (x=50-100, y=50-100)
    expect(pointInPolygon({ x: 75, y: 75 }, concave)).toBe(false);
    expect(pointInPolygon({ x: 75, y: 55 }, concave)).toBe(false);
    // Top-left area inside the vertical bar
    expect(pointInPolygon({ x: 25, y: 75 }, concave)).toBe(true);
    // Right side horizontal bar
    expect(pointInPolygon({ x: 75, y: 25 }, concave)).toBe(true);
  });

  it('should handle polygon with single point', () => {
    const point = [[50, 50]];
    expect(pointInPolygon({ x: 50, y: 50 }, point)).toBe(false);
  });

  it('should handle polygon with two points (line)', () => {
    const line = [[0, 0], [100, 100]];
    expect(pointInPolygon({ x: 50, y: 50 }, line)).toBe(false);
  });

  it('should handle empty polygon', () => {
    expect(pointInPolygon({ x: 50, y: 50 }, [])).toBe(false);
  });

  it('should handle point at polygon vertex', () => {
    const result = pointInPolygon({ x: 0, y: 0 }, square);
    expect(typeof result).toBe('boolean');
  });

  it('should handle very small polygon', () => {
    const tiny = [[0, 0], [1, 0], [1, 1], [0, 1]];
    expect(pointInPolygon({ x: 0.5, y: 0.5 }, tiny)).toBe(true);
    expect(pointInPolygon({ x: 2, y: 0.5 }, tiny)).toBe(false);
  });

  it('should handle very large polygon', () => {
    const large = [[0, 0], [10000, 0], [10000, 10000], [0, 10000]];
    expect(pointInPolygon({ x: 5000, y: 5000 }, large)).toBe(true);
    expect(pointInPolygon({ x: -100, y: 5000 }, large)).toBe(false);
  });

  it('should handle negative coordinates', () => {
    const negative = [[-100, -100], [100, -100], [100, 100], [-100, 100]];
    expect(pointInPolygon({ x: 0, y: 0 }, negative)).toBe(true);
    expect(pointInPolygon({ x: -50, y: -50 }, negative)).toBe(true);
    expect(pointInPolygon({ x: -150, y: 0 }, negative)).toBe(false);
  });

  it('should handle collinear vertices', () => {
    // Square with extra collinear point on edge
    const withCollinear = [[0, 0], [50, 0], [100, 0], [100, 100], [0, 100]];
    expect(pointInPolygon({ x: 50, y: 50 }, withCollinear)).toBe(true);
    expect(pointInPolygon({ x: 150, y: 50 }, withCollinear)).toBe(false);
  });
});

describe('findContainingRoom', () => {
  const rooms = [
    {
      id: 'living',
      name: 'Living Room',
      points: [[0, 0], [400, 0], [400, 300], [0, 300]]
    },
    {
      id: 'kitchen',
      name: 'Kitchen',
      points: [[400, 0], [700, 0], [700, 300], [400, 300]]
    },
    {
      id: 'bedroom',
      name: 'Bedroom',
      points: [[0, 300], [400, 300], [400, 600], [0, 600]]
    }
  ];

  it('should find room containing point', () => {
    const room1 = findContainingRoom(rooms, { x: 200, y: 150 });
    expect(room1).toBe(rooms[0]); // living
    expect(room1.id).toBe('living');

    const room2 = findContainingRoom(rooms, { x: 500, y: 150 });
    expect(room2).toBe(rooms[1]); // kitchen
    expect(room2.id).toBe('kitchen');

    const room3 = findContainingRoom(rooms, { x: 200, y: 450 });
    expect(room3).toBe(rooms[2]); // bedroom
    expect(room3.id).toBe('bedroom');
  });

  it('should return null when point is outside all rooms', () => {
    expect(findContainingRoom(rooms, { x: -50, y: 150 })).toBeNull();
    expect(findContainingRoom(rooms, { x: 800, y: 150 })).toBeNull();
    expect(findContainingRoom(rooms, { x: 200, y: -50 })).toBeNull();
    expect(findContainingRoom(rooms, { x: 200, y: 700 })).toBeNull();
  });

  it('should return first matching room if rooms overlap', () => {
    const overlapping = [
      { id: 'room1', points: [[0, 0], [200, 0], [200, 200], [0, 200]] },
      { id: 'room2', points: [[100, 100], [300, 100], [300, 300], [100, 300]] }
    ];
    const result = findContainingRoom(overlapping, { x: 150, y: 150 });
    expect(result.id).toBe('room1'); // First room in array
  });

  it('should handle empty rooms array', () => {
    expect(findContainingRoom([], { x: 100, y: 100 })).toBeNull();
  });

  it('should handle single room', () => {
    const singleRoom = [{ id: 'only', points: [[0, 0], [100, 0], [100, 100], [0, 100]] }];
    expect(findContainingRoom(singleRoom, { x: 50, y: 50 }).id).toBe('only');
    expect(findContainingRoom(singleRoom, { x: 150, y: 50 })).toBeNull();
  });

  it('should handle rooms with non-rectangular shapes', () => {
    const irregular = [
      { id: 'triangle', points: [[0, 0], [100, 0], [50, 100]] },
      { id: 'pentagon', points: [[200, 0], [300, 0], [300, 50], [250, 100], [200, 50]] }
    ];
    expect(findContainingRoom(irregular, { x: 50, y: 30 }).id).toBe('triangle');
    expect(findContainingRoom(irregular, { x: 250, y: 40 }).id).toBe('pentagon');
    expect(findContainingRoom(irregular, { x: 150, y: 50 })).toBeNull();
  });

  it('should handle point on shared boundary between rooms', () => {
    // Point at x=400 (shared edge between living and kitchen)
    const result = findContainingRoom(rooms, { x: 400, y: 150 });
    // Result depends on ray-casting implementation; just verify it's a valid result
    expect(result === null || result.id === 'living' || result.id === 'kitchen').toBe(true);
  });

  it('should handle rooms with negative coordinates', () => {
    const negativeRooms = [
      { id: 'neg', points: [[-100, -100], [100, -100], [100, 100], [-100, 100]] }
    ];
    expect(findContainingRoom(negativeRooms, { x: 0, y: 0 }).id).toBe('neg');
    expect(findContainingRoom(negativeRooms, { x: -50, y: -50 }).id).toBe('neg');
    expect(findContainingRoom(negativeRooms, { x: -200, y: 0 })).toBeNull();
  });

  it('should handle very small rooms', () => {
    const tiny = [{ id: 'tiny', points: [[0, 0], [1, 0], [1, 1], [0, 1]] }];
    expect(findContainingRoom(tiny, { x: 0.5, y: 0.5 }).id).toBe('tiny');
    expect(findContainingRoom(tiny, { x: 2, y: 0.5 })).toBeNull();
  });

  it('should handle very large rooms', () => {
    const huge = [{ id: 'huge', points: [[0, 0], [10000, 0], [10000, 10000], [0, 10000]] }];
    expect(findContainingRoom(huge, { x: 5000, y: 5000 }).id).toBe('huge');
    expect(findContainingRoom(huge, { x: -100, y: 5000 })).toBeNull();
  });
});

import {
  projectPointToSegment,
  isPointOnPolygonEdge,
  buildRectPoints,
  buildCirclePoints,
  buildEllipsePoints,
} from './geometry.js';
import { smartSnapToWalls } from './snap.js';

describe('room shape helpers & wall connection', () => {
  const square = [[0, 0], [100, 0], [100, 100], [0, 100]];

  it('projectPointToSegment clamps to the segment ends', () => {
    const r = projectPointToSegment({ x: 150, y: 10 }, [0, 0], [100, 0]);
    expect(r.point).toEqual({ x: 100, y: 0 });
    expect(r.t).toBe(1);
  });

  it('isPointOnPolygonEdge accepts wall points and rejects interior points', () => {
    expect(isPointOnPolygonEdge([100, 50], square)).toBe(true);
    expect(isPointOnPolygonEdge([50, 50], square)).toBe(false);
  });

  it('smartSnapToWalls does not snap to the infinite extension of a wall', () => {
    // (300, 2) is collinear-ish with the top wall but 200 cm past its end
    expect(smartSnapToWalls(300, 2, [{ id: 'a', points: square }], null, 12).snappedWall).toBeFalsy();
    const hit = smartSnapToWalls(104, 40, [{ id: 'a', points: square }], null, 12);
    expect(hit.snappedWall.roomId).toBe('a');
    expect([hit.x, hit.y]).toEqual([100, 40]);
  });

  it('builds normalized rect, circle and ellipse polygons', () => {
    expect(buildRectPoints(100, 80, 0, 0)).toEqual([[0, 0], [100, 0], [100, 80], [0, 80]]);
    const c = buildCirclePoints(0, 0, 50, 28);
    expect(c).toHaveLength(28);
    c.forEach(([x, y]) => expect(Math.abs(Math.hypot(x, y) - 50)).toBeLessThanOrEqual(1));
    const e = buildEllipsePoints(0, 0, 100, 40, 32);
    expect(Math.max(...e.map((p) => p[0]))).toBe(100);
    expect(Math.max(...e.map((p) => p[1]))).toBe(40);
  });
});

import { wallClearances } from './geometry.js';

describe('wallClearances', () => {
  it('measures box edges to the nearest wall on each side, including L-shaped rooms', () => {
    // L room: 0..400 wide at the top, right part only 0..200 tall
    const L = [[0, 0], [400, 0], [400, 200], [200, 200], [200, 400], [0, 400]];
    const c = wallClearances({ minX: 50, maxX: 150, minY: 250, maxY: 300 }, L);
    expect(c.left.dist).toBe(50);
    expect(c.right.dist).toBe(50); // inner corner wall at x=200
    expect(c.up.dist).toBe(250);
    expect(c.down.dist).toBe(100);
    expect(c.right.to).toEqual([200, 275]);
  });
});
