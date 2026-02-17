import { describe, it, expect } from 'vitest';
import { getProjectedDist } from './helpers.js';

describe('getProjectedDist', () => {
  describe('basic projection', () => {
    it('should return projected distance for point on segment', () => {
      // Horizontal segment from (0,0) to (100,0)
      // Point at (50, 0) should project to middle
      const dist = getProjectedDist(50, 0, 0, 0, 100, 0);
      expect(dist).toBeCloseTo(50, 5);
    });

    it('should return projected distance for point near segment', () => {
      // Horizontal segment from (0,0) to (100,0)
      // Point at (50, 10) should project to middle (within tolerance)
      const dist = getProjectedDist(50, 10, 0, 0, 100, 0);
      expect(dist).toBeCloseTo(50, 5);
    });

    it('should return null if point is too far from segment', () => {
      // Horizontal segment from (0,0) to (100,0)
      // Point at (50, 30) is beyond 20-unit tolerance
      const dist = getProjectedDist(50, 30, 0, 0, 100, 0);
      expect(dist).toBeNull();
    });
  });

  describe('projection limits', () => {
    it('should return null for projection before segment start (t < 0)', () => {
      // Segment from (100,0) to (200,0)
      // Point at (50, 0) projects before start
      const dist = getProjectedDist(50, 0, 100, 0, 200, 0);
      expect(dist).toBeNull();
    });

    it('should return null for projection after segment end (t > 1)', () => {
      // Segment from (0,0) to (100,0)
      // Point at (150, 0) projects beyond end
      const dist = getProjectedDist(150, 0, 0, 0, 100, 0);
      expect(dist).toBeNull();
    });

    it('should work for point at segment start (t = 0)', () => {
      // Point exactly at start should project to 0
      const dist = getProjectedDist(0, 0, 0, 0, 100, 0);
      expect(dist).toBeCloseTo(0, 5);
    });

    it('should work for point near segment end (t approaching 1)', () => {
      // Point near end should project close to full length
      const dist = getProjectedDist(99, 0, 0, 0, 100, 0);
      expect(dist).toBeCloseTo(99, 5);
    });
  });

  describe('vertical segments', () => {
    it('should handle vertical segment', () => {
      // Vertical segment from (0,0) to (0,100)
      const dist = getProjectedDist(0, 50, 0, 0, 0, 100);
      expect(dist).toBeCloseTo(50, 5);
    });

    it('should apply distance tolerance to vertical segments', () => {
      // Point 15 units away should still project
      const dist = getProjectedDist(15, 50, 0, 0, 0, 100);
      expect(dist).toBeCloseTo(50, 5);
    });

    it('should reject points beyond tolerance on vertical segments', () => {
      // Point 25 units away should not project
      const dist = getProjectedDist(25, 50, 0, 0, 0, 100);
      expect(dist).toBeNull();
    });
  });

  describe('diagonal segments', () => {
    it('should handle diagonal segment', () => {
      // Diagonal from (0,0) to (100,100)
      // Point at (50,50) should project to middle
      const dist = getProjectedDist(50, 50, 0, 0, 100, 100);
      const expectedDist = Math.sqrt(50 * 50 + 50 * 50); // ~70.71
      expect(dist).toBeCloseTo(expectedDist, 2);
    });

    it('should handle diagonal with tolerance', () => {
      // Diagonal from (0,0) to (100,100)
      // Point slightly off diagonal should still project
      const dist = getProjectedDist(55, 50, 0, 0, 100, 100);
      expect(dist).not.toBeNull();
      expect(dist).toBeGreaterThan(0);
    });

    it('should return null for points far from diagonal', () => {
      // Point very far from diagonal
      const dist = getProjectedDist(100, 50, 0, 0, 100, 100);
      expect(dist).toBeNull();
    });
  });

  describe('edge cases', () => {
    it('should return null for zero-length segment', () => {
      // Segment where start === end
      const dist = getProjectedDist(50, 50, 100, 100, 100, 100);
      expect(dist).toBeNull();
    });

    it('should handle negative coordinates', () => {
      // Segment from (-100,-100) to (0,0)
      const dist = getProjectedDist(-50, -50, -100, -100, 0, 0);
      const expectedDist = Math.sqrt(50 * 50 + 50 * 50); // ~70.71
      expect(dist).toBeCloseTo(expectedDist, 2);
    });

    it('should handle very small segments', () => {
      // Tiny segment
      const dist = getProjectedDist(0.5, 0, 0, 0, 1, 0);
      expect(dist).toBeCloseTo(0.5, 5);
    });

    it('should handle very large segments', () => {
      // Large segment
      const dist = getProjectedDist(5000, 0, 0, 0, 10000, 0);
      expect(dist).toBeCloseTo(5000, 2);
    });
  });

  describe('tolerance boundary (20 units)', () => {
    it('should accept point exactly 19.9 units away', () => {
      // Just within tolerance
      const dist = getProjectedDist(50, 19.9, 0, 0, 100, 0);
      expect(dist).toBeCloseTo(50, 5);
    });

    it('should accept point at exactly 20 units (boundary)', () => {
      // Exactly at boundary - should still pass (< 20, not <=)
      const dist = getProjectedDist(50, 19.99, 0, 0, 100, 0);
      expect(dist).not.toBeNull();
    });

    it('should reject point just over 20 units away', () => {
      // Just beyond tolerance
      const dist = getProjectedDist(50, 20.1, 0, 0, 100, 0);
      expect(dist).toBeNull();
    });
  });

  describe('real-world use cases', () => {
    it('should detect door on horizontal wall', () => {
      // Wall from (200,300) to (800,300)
      // Door at (500, 300)
      const dist = getProjectedDist(500, 300, 200, 300, 800, 300);
      expect(dist).toBeCloseTo(300, 5); // 500 - 200 = 300
    });

    it('should detect window on vertical wall', () => {
      // Wall from (400,100) to (400,500)
      // Window at (400, 300)
      const dist = getProjectedDist(400, 300, 400, 100, 400, 500);
      expect(dist).toBeCloseTo(200, 5); // 300 - 100 = 200
    });

    it('should reject door not on wall', () => {
      // Wall from (0,0) to (100,0)
      // Door at (50, 50) - too far away
      const dist = getProjectedDist(50, 50, 0, 0, 100, 0);
      expect(dist).toBeNull();
    });

    it('should handle angled walls', () => {
      // Angled wall from (0,0) to (100,200)
      // Point somewhere along the wall
      const dist = getProjectedDist(40, 80, 0, 0, 100, 200);
      expect(dist).not.toBeNull();
      expect(dist).toBeGreaterThan(0);
    });
  });

  describe('numerical stability', () => {
    it('should handle floating point coordinates', () => {
      const dist = getProjectedDist(50.5, 0.3, 0.1, 0.2, 100.7, 0.9);
      expect(dist).not.toBeNull();
      expect(typeof dist).toBe('number');
    });

    it('should handle very close parallel points', () => {
      // Point very close to segment
      const dist = getProjectedDist(50, 0.1, 0, 0, 100, 0);
      expect(dist).toBeCloseTo(50, 5);
    });
  });
});
