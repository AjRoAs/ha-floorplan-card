import { describe, it, expect } from 'vitest';
import { getCameraDirection } from './cameraDirection.js';

describe('getCameraDirection', () => {
  describe('target_offset priority', () => {
    it('should use target_offset when both x and z are defined', () => {
      const entity = {
        target_offset: { x: 100, z: 50 },
        rot: 90, // Should be ignored
      };
      const result = getCameraDirection(entity, 200, 300);
      
      expect(result.targetX).toBe(300); // 200 + 100
      expect(result.targetZ).toBe(350); // 300 + 50
      expect(result.dx).toBeCloseTo(100 / Math.hypot(100, 50), 5);
      expect(result.dz).toBeCloseTo(50 / Math.hypot(100, 50), 5);
    });

    it('should use target_offset with only x defined', () => {
      const entity = {
        target_offset: { x: 100 },
        rot: 90,
      };
      const result = getCameraDirection(entity, 200, 300);
      
      expect(result.targetX).toBe(300); // 200 + 100
      expect(result.targetZ).toBe(300); // 300 + 0
      expect(result.dx).toBeCloseTo(1, 5); // Normalized (100,0) -> (1,0)
      expect(result.dz).toBeCloseTo(0, 5);
    });

    it('should use target_offset with only z defined', () => {
      const entity = {
        target_offset: { z: 100 },
        rot: 90,
      };
      const result = getCameraDirection(entity, 200, 300);
      
      expect(result.targetX).toBe(200); // 200 + 0
      expect(result.targetZ).toBe(400); // 300 + 100
      expect(result.dx).toBeCloseTo(0, 5);
      expect(result.dz).toBeCloseTo(1, 5); // Normalized (0,100) -> (0,1)
    });

    it('should use target_offset even with zero values (x=0, z=0)', () => {
      const entity = {
        target_offset: { x: 0, z: 0 },
        rot: 90,
      };
      const result = getCameraDirection(entity, 200, 300, {});
      
      // target_offset exists with x and z defined, so should use it
      // Even though x=0 and z=0, the condition checks for undefined, not falsy
      expect(result.targetX).toBe(200); // 200 + 0
      expect(result.targetZ).toBe(300); // 300 + 0
    });

    it('should fall back to rot when target_offset is empty object', () => {
      const entity = {
        target_offset: {},
        rot: 0,
      };
      const result = getCameraDirection(entity, 200, 300, {});
      
      // Should fall back to rot-based calculation because neither x nor z are defined
      // rot=0, angleRad = π/2, tx = 200 + 300*0 = 200, tz = 300 - 300*1 = 0
      expect(result.targetX).toBeCloseTo(200, 2);
      expect(result.targetZ).toBeCloseTo(0, 2);
    });
  });

  describe('rotation fallback', () => {
    it('should use rot when target_offset is not provided', () => {
      const entity = { rot: 0 };
      const result = getCameraDirection(entity, 200, 300, {});
      
      // rot=0 means East (0°), angleRad = π/2 - 0 = π/2 (90°)
      // cos(π/2) = 0, sin(π/2) = 1
      // tx = 200 + 300*0 = 200, tz = 300 - 300*1 = 0
      expect(result.targetX).toBeCloseTo(200, 2);
      expect(result.targetZ).toBeCloseTo(0, 2);
      expect(result.dx).toBeCloseTo(0, 5);
      expect(result.dz).toBeCloseTo(-1, 5);
    });

    it('should handle rot=90 (South)', () => {
      const entity = { rot: 90 };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // rot=90, angleRad = π/2 - π/2 = 0
      // cos(0) = 1, sin(0) = 0
      // tx = 0 + 300*1 = 300, tz = 0 - 300*0 = 0
      expect(result.targetX).toBeCloseTo(300, 2);
      expect(result.targetZ).toBeCloseTo(0, 2);
      expect(result.dx).toBeCloseTo(1, 5);
      expect(result.dz).toBeCloseTo(0, 5);
    });

    it('should handle rot=180 (West)', () => {
      const entity = { rot: 180 };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // rot=180, angleRad = π/2 - π = -π/2
      // cos(-π/2) = 0, sin(-π/2) = -1
      // tx = 0 + 300*0 = 0, tz = 0 - 300*(-1) = 300
      expect(result.targetX).toBeCloseTo(0, 2);
      expect(result.targetZ).toBeCloseTo(300, 2);
      expect(result.dx).toBeCloseTo(0, 5);
      expect(result.dz).toBeCloseTo(1, 5);
    });

    it('should handle rot=270 (North)', () => {
      const entity = { rot: 270 };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // rot=270, angleRad = π/2 - 3π/2 = -π
      // cos(-π) = -1, sin(-π) = 0
      // tx = 0 + 300*(-1) = -300, tz = 0 - 300*0 = 0
      expect(result.targetX).toBeCloseTo(-300, 2);
      expect(result.targetZ).toBeCloseTo(0, 2);
      expect(result.dx).toBeCloseTo(-1, 5);
      expect(result.dz).toBeCloseTo(0, 5);
    });

    it('should default rot to 0 if not provided', () => {
      const entity = {};
      const result = getCameraDirection(entity, 200, 300, {});
      
      // Should behave like rot=0
      expect(result.targetX).toBeCloseTo(200, 2);
      expect(result.targetZ).toBeCloseTo(0, 2);
    });

    it('should use custom fov_range when provided', () => {
      const entity = { rot: 0, fov_range: 500 };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // With range=500, target should be 500 units away
      const distance = Math.hypot(result.targetX - 0, result.targetZ - 0);
      expect(distance).toBeCloseTo(500, 2);
    });

    it('should default fov_range to 300 if not provided', () => {
      const entity = { rot: 0 };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // Default range=300
      const distance = Math.hypot(result.targetX - 0, result.targetZ - 0);
      expect(distance).toBeCloseTo(300, 2);
    });
  });

  describe('opts.invertX and opts.invertZ', () => {
    it('should invert x offset when invertX is true', () => {
      const entity = { target_offset: { x: 100, z: 50 } };
      const result = getCameraDirection(entity, 200, 300, { invertX: true });
      
      expect(result.targetX).toBe(100); // 200 + (-100)
      expect(result.targetZ).toBe(350); // 300 + 50
      expect(result.dx).toBeCloseTo(-100 / Math.hypot(100, 50), 5);
      expect(result.dz).toBeCloseTo(50 / Math.hypot(100, 50), 5);
    });

    it('should invert z offset when invertZ is true', () => {
      const entity = { target_offset: { x: 100, z: 50 } };
      const result = getCameraDirection(entity, 200, 300, { invertZ: true });
      
      expect(result.targetX).toBe(300); // 200 + 100
      expect(result.targetZ).toBe(250); // 300 + (-50)
      expect(result.dx).toBeCloseTo(100 / Math.hypot(100, 50), 5);
      expect(result.dz).toBeCloseTo(-50 / Math.hypot(100, 50), 5);
    });

    it('should invert both when both flags are true', () => {
      const entity = { target_offset: { x: 100, z: 50 } };
      const result = getCameraDirection(entity, 200, 300, { invertX: true, invertZ: true });
      
      expect(result.targetX).toBe(100); // 200 + (-100)
      expect(result.targetZ).toBe(250); // 300 + (-50)
      expect(result.dx).toBeCloseTo(-100 / Math.hypot(100, 50), 5);
      expect(result.dz).toBeCloseTo(-50 / Math.hypot(100, 50), 5);
    });

    it('should not affect rot-based calculation', () => {
      const entity = { rot: 45 };
      const normalResult = getCameraDirection(entity, 0, 0, {});
      const invertedResult = getCameraDirection(entity, 0, 0, { invertX: true, invertZ: true });
      
      // Inversion only applies to target_offset, not rot
      expect(invertedResult.targetX).toBeCloseTo(normalResult.targetX, 5);
      expect(invertedResult.targetZ).toBeCloseTo(normalResult.targetZ, 5);
    });
  });

  describe('angleRad calculation', () => {
    it('should calculate angleRad from target_offset', () => {
      const entity = { target_offset: { x: 100, z: 0 } };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // atan2(-0, 100) = atan2(0, 100) = 0
      expect(result.angleRad).toBeCloseTo(0, 5);
    });

    it('should calculate angleRad for diagonal offset', () => {
      const entity = { target_offset: { x: 100, z: 100 } };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // atan2(-100, 100) = atan2(-1, 1) = -π/4 = -45°
      expect(result.angleRad).toBeCloseTo(-Math.PI / 4, 5);
    });

    it('should calculate angleRad from rot', () => {
      const entity = { rot: 90 };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // angleRad = π/2 - 90*(π/180) = π/2 - π/2 = 0
      expect(result.angleRad).toBeCloseTo(0, 5);
    });
  });

  describe('normalized direction vectors (dx, dz)', () => {
    it('should return normalized direction vector from target_offset', () => {
      const entity = { target_offset: { x: 300, z: 400 } };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // Vector (300, 400) has length 500
      expect(result.dx).toBeCloseTo(300 / 500, 5);
      expect(result.dz).toBeCloseTo(400 / 500, 5);
      
      // Verify normalization
      const length = Math.hypot(result.dx, result.dz);
      expect(length).toBeCloseTo(1, 5);
    });

    it('should return normalized direction vector from rot', () => {
      const entity = { rot: 45 };
      const result = getCameraDirection(entity, 0, 0, {});
      
      // Verify normalization
      const length = Math.hypot(result.dx, result.dz);
      expect(length).toBeCloseTo(1, 5);
    });

    it('should handle zero-length offset gracefully', () => {
      const entity = { target_offset: { x: 0, z: 0 } };
      const result = getCameraDirection(entity, 100, 200, {});
      
      // Length is 0, but we divide by (length || 1) to prevent NaN
      expect(result.dx).toBe(0);
      expect(result.dz).toBe(0);
      expect(result.targetX).toBe(100);
      expect(result.targetZ).toBe(200);
    });
  });

  describe('real-world camera positions', () => {
    it('should calculate direction for camera at room corner looking to center', () => {
      const entity = { target_offset: { x: 200, z: 150 } };
      const result = getCameraDirection(entity, 50, 50, {});
      
      expect(result.targetX).toBe(250); // 50 + 200
      expect(result.targetZ).toBe(200); // 50 + 150
      
      const length = Math.hypot(result.dx, result.dz);
      expect(length).toBeCloseTo(1, 5);
    });

    it('should calculate direction for north-facing camera', () => {
      const entity = { rot: 270, fov_range: 800 };
      const result = getCameraDirection(entity, 400, 400, {});
      
      // North is rot=270, should point in negative X direction
      expect(result.targetX).toBeLessThan(400);
      expect(result.dx).toBeLessThan(0);
      
      const distance = Math.hypot(result.targetX - 400, result.targetZ - 400);
      expect(distance).toBeCloseTo(800, 2);
    });
  });

  describe('edge cases', () => {
    it('should handle negative camera positions', () => {
      const entity = { target_offset: { x: 100, z: 100 } };
      const result = getCameraDirection(entity, -50, -50, {});
      
      expect(result.targetX).toBe(50);
      expect(result.targetZ).toBe(50);
    });

    it('should handle very large coordinates', () => {
      const entity = { target_offset: { x: 10000, z: 10000 } };
      const result = getCameraDirection(entity, 5000, 5000, {});
      
      expect(result.targetX).toBe(15000);
      expect(result.targetZ).toBe(15000);
    });

    it('should handle fractional offsets', () => {
      const entity = { target_offset: { x: 12.5, z: 37.8 } };
      const result = getCameraDirection(entity, 100.2, 200.4, {});
      
      expect(result.targetX).toBeCloseTo(112.7, 5);
      expect(result.targetZ).toBeCloseTo(238.2, 5);
    });

    it('should handle rot as floating point', () => {
      const entity = { rot: 45.5 };
      const result = getCameraDirection(entity, 0, 0, {});
      
      expect(result.angleRad).toBeCloseTo(Math.PI / 2 - (45.5 * Math.PI / 180), 5);
    });
  });
});
