import { describe, it, expect } from 'vitest';
import { findNearestWall, reattachOpenings } from './wall-detector.js';

describe('findNearestWall', () => {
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
    }
  ];

  it('should find nearest wall segment', () => {
    const result = findNearestWall(rooms, { x: 200, y: 10 });
    expect(result).not.toBeNull();
    expect(result.roomId).toBe('living');
    expect(result.segmentIndex).toBe(0); // Top wall [0,0] → [400,0]
    expect(result.projectedPoint.x).toBeCloseTo(200, 1);
    expect(result.projectedPoint.y).toBeCloseTo(0, 1);
  });

  it('should return null when point is beyond maxDistance', () => {
    const result = findNearestWall(rooms, { x: 200, y: 100 }, 30);
    expect(result).toBeNull(); // Point is 100 units from top wall, beyond maxDistance 30
  });

  it('should respect maxDistance parameter', () => {
    const result1 = findNearestWall(rooms, { x: 200, y: 40 }, 50);
    expect(result1).not.toBeNull(); // Within 50 units

    const result2 = findNearestWall(rooms, { x: 200, y: 40 }, 30);
    expect(result2).toBeNull(); // Beyond 30 units
  });

  it('should calculate rotation for horizontal wall', () => {
    const result = findNearestWall(rooms, { x: 200, y: 10 });
    expect(result.rotation).toBeCloseTo(0, 1); // Horizontal wall pointing right
  });

  it('should calculate rotation for vertical wall', () => {
    const result = findNearestWall(rooms, { x: 10, y: 150 });
    expect(result.roomId).toBe('living');
    expect(result.segmentIndex).toBe(3); // Left wall [0,300] → [0,0]
    expect(result.rotation).toBeCloseTo(270, 1); // Vertical wall pointing down
  });

  it('should snap rotation to angleSnapDeg when specified', () => {
    // Horizontal wall (0 degrees) should stay 0
    const result1 = findNearestWall(rooms, { x: 200, y: 10 }, 30, 15);
    expect(result1.rotation).toBe(0);

    // Vertical wall (90 degrees)
    const result2 = findNearestWall(rooms, { x: 405, y: 150 }, 30, 15);
    expect(result2.rotation).toBeCloseTo(90, 1);
  });

  it('should project point onto segment correctly', () => {
    const result = findNearestWall(rooms, { x: 200, y: 10 });
    expect(result.projectedPoint.x).toBeCloseTo(200, 1);
    expect(result.projectedPoint.y).toBeCloseTo(0, 1);
    expect(result.roomId).toBe('living');
  });

  it('should handle point near corner', () => {
    const result = findNearestWall(rooms, { x: 5, y: 5 });
    expect(result).not.toBeNull();
    // Should snap to either top wall or left wall (both equidistant)
    expect(['living']).toContain(result.roomId);
  });

  it('should find wall in second room when closer', () => {
    const result = findNearestWall(rooms, { x: 550, y: 10 });
    expect(result.roomId).toBe('kitchen');
    expect(result.segmentIndex).toBe(0); // Top wall of kitchen
  });

  it('should handle shared wall between rooms', () => {
    // Point near shared wall at x=400
    const result = findNearestWall(rooms, { x: 400, y: 150 });
    // Could match either room's shared wall - just verify it finds something
    expect(result).not.toBeNull();
    expect([2, 1]).toContain(result.segmentIndex); // Either room's right/left wall
  });

  it('should handle empty rooms array', () => {
    const result = findNearestWall([], { x: 200, y: 150 });
    expect(result).toBeNull();
  });

  it('should handle single-point room (degenerate)', () => {
    const degenerateRooms = [{ id: 'point', points: [[100, 100]] }];
    const result = findNearestWall(degenerateRooms, { x: 105, y: 100 });
    expect(result).toBeNull(); // No valid segments
  });

  it('should handle two-point room (line segment)', () => {
    const lineRoom = [{ id: 'line', points: [[0, 0], [100, 0]] }];
    const result = findNearestWall(lineRoom, { x: 50, y: 10 });
    expect(result).not.toBeNull();
    expect(result.roomId).toBe('line');
    expect(result.projectedPoint.x).toBeCloseTo(50, 1);
    expect(result.projectedPoint.y).toBeCloseTo(0, 1);
  });

  it('should clamp projection to segment endpoints', () => {
    // Point far past segment end
    const result = findNearestWall(rooms, { x: 500, y: 10 }, 200);
    expect(result).not.toBeNull();
    // Should project to nearest endpoint of nearest segment
    const projX = result.projectedPoint.x;
    const projY = result.projectedPoint.y;
    // Verify it's clamped to a valid segment point
    expect(projX).toBeGreaterThanOrEqual(0);
    expect(projY).toBeGreaterThanOrEqual(0);
  });

  it('should handle negative coordinates', () => {
    const negativeRooms = [
      { id: 'neg', points: [[-100, -100], [100, -100], [100, 100], [-100, 100]] }
    ];
    const result = findNearestWall(negativeRooms, { x: 0, y: -105 });
    expect(result).not.toBeNull();
    expect(result.roomId).toBe('neg');
    expect(result.projectedPoint.y).toBeCloseTo(-100, 1);
  });

  it('should handle diagonal walls', () => {
    const diagonalRooms = [
      { id: 'triangle', points: [[0, 0], [100, 0], [50, 100]] }
    ];
    const result = findNearestWall(diagonalRooms, { x: 55, y: 45 }, 50);
    expect(result).not.toBeNull();
    // Should find one of the diagonal segments
    expect(result.roomId).toBe('triangle');
  });

  it('should prefer closer wall when multiple walls are within maxDistance', () => {
    // Point equidistant from top and bottom walls but slightly closer to top
    const result = findNearestWall(rooms, { x: 200, y: 5 }, 300);
    expect(result.segmentIndex).toBe(0); // Top wall
    expect(result.projectedPoint.y).toBeCloseTo(0, 1);
  });

  it('should handle angleSnapDeg of 90 degrees', () => {
    const result = findNearestWall(rooms, { x: 200, y: 10 }, 30, 90);
    expect(result.rotation).toBe(0); // 0 snaps to 0

    const result2 = findNearestWall(rooms, { x: 405, y: 150 }, 30, 90);
    expect(result2.rotation).toBe(90); // 90 snaps to 90
  });

  it('should handle angleSnapDeg of 45 degrees', () => {
    // Create a diagonal wall at ~26.57 degrees
    const diagonalRooms = [
      { id: 'diagonal', points: [[0, 0], [200, 100], [200, 200], [0, 100]] }
    ];
    const result = findNearestWall(diagonalRooms, { x: 105, y: 55 }, 50, 45);
    expect(result).not.toBeNull();
    // Rotation should snap to nearest 45-degree multiple (0, 45, 90, etc.)
    expect(result.rotation % 45).toBeCloseTo(0, 0);
  });

  it('should handle very large rooms', () => {
    const hugeRooms = [
      { id: 'huge', points: [[0, 0], [10000, 0], [10000, 10000], [0, 10000]] }
    ];
    const result = findNearestWall(hugeRooms, { x: 5000, y: 20 }, 50);
    expect(result).not.toBeNull();
    expect(result.roomId).toBe('huge');
  });

  it('should handle very small rooms', () => {
    const tiny = [
      { id: 'tiny', points: [[0, 0], [10, 0], [10, 10], [0, 10]] }
    ];
    const result = findNearestWall(tiny, { x: 5, y: 3 }, 10);
    expect(result).not.toBeNull();
    expect(result.roomId).toBe('tiny');
  });

  it('should return rotation in 0-360 range', () => {
    const result = findNearestWall(rooms, { x: 200, y: 305 });
    expect(result).not.toBeNull();
    expect(result.rotation).toBeGreaterThanOrEqual(0);
    expect(result.rotation).toBeLessThan(360);
  });

  it('should handle concave polygons', () => {
    const concave = [
      { id: 'L', points: [[0, 0], [200, 0], [200, 100], [100, 100], [100, 200], [0, 200]] }
    ];
    const result = findNearestWall(concave, { x: 105, y: 105 }, 50);
    expect(result).not.toBeNull();
    expect(result.roomId).toBe('L');
  });
});

import { snapOpeningToWall } from './wall-detector.js';

describe('snapOpeningToWall', () => {
  const a = { id: 'a', points: [[0, 0], [400, 0], [400, 300], [0, 300]] };
  const b = { id: 'b', points: [[400, 0], [800, 0], [800, 300], [400, 300]] };

  it('projects onto the nearest wall of any room and orients along it', () => {
    const s = snapOpeningToWall([a, b], { x: 600, y: 290 }, 90, 0);
    expect(s).toMatchObject({ x: 600, z: 300, rot: 0, roomId: 'b' });
    const v = snapOpeningToWall([a, b], { x: 812, y: 150 }, 90, 0);
    expect(v).toMatchObject({ x: 800, z: 150 });
    expect([90, 270]).toContain(v.rot);
  });

  it('keeps the current facing (θ vs θ+180) closest to the current rotation', () => {
    expect(snapOpeningToWall([a], { x: 200, y: 5 }, 90, 170).rot).toBe(180);
    expect(snapOpeningToWall([a], { x: 200, y: 5 }, 90, 10).rot).toBe(0);
  });

  it('clamps the centre so the opening fits inside the wall segment', () => {
    const s = snapOpeningToWall([a], { x: 10, y: 3 }, 90, 0);
    expect(s.x).toBe(45);
  });

  it('returns null away from walls', () => {
    expect(snapOpeningToWall([a], { x: 200, y: 150 }, 90, 0)).toBeNull();
  });
});

describe('reattachOpenings', () => {
  const before = [{ id: 'a', points: [[0, 0], [200, 0], [200, 100], [0, 100]] }];

  it('keeps the distance to the wall end that did not move', () => {
    // corner (200,0) moves to (300,0): the door stays 100 cm from the fixed (0,0) end
    const after = [{ id: 'a', points: [[0, 0], [300, 0], [200, 100], [0, 100]] }];
    const res = reattachOpenings(before, after, [{ x: 100, z: 0, w: 80, rot: 0 }]);
    expect(res[0]).toMatchObject({ x: 100, z: 0, rot: 0 });
  });

  it('follows a translated wall and leaves other openings alone', () => {
    const after = [{ id: 'a', points: [[0, -20], [200, -20], [200, 100], [0, 100]] }];
    const res = reattachOpenings(before, after, [{ x: 100, z: 0, rot: 0 }, { x: 0, z: 50, rot: 90 }]);
    expect(res[0]).toMatchObject({ x: 100, z: -20 });
    expect(res[1]).toMatchObject({ x: 0, z: 50, rot: 90 });
  });

  it('returns null when vertex count changed or nothing is attached', () => {
    const inserted = [{ id: 'a', points: [[0, 0], [100, 0], [200, 0], [200, 100], [0, 100]] }];
    expect(reattachOpenings(before, inserted, [{ x: 100, z: 0 }])).toBeNull();
    expect(reattachOpenings(before, before.map(r => ({ ...r, points: r.points.map(p => [...p]) })), [{ x: 100, z: 0 }])).toBeNull();
  });
});
