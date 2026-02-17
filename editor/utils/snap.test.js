import { describe, it, expect, beforeEach, vi } from 'vitest';
import { snapToGrid, snapToGridIfEnabled, snapAngle, smartSnap } from './snap.js';
import { store } from '../state/editor-store.js';

describe('snapToGrid', () => {
  it('should snap point to nearest grid position', () => {
    expect(snapToGrid({ x: 13, y: 27 }, 10)).toEqual({ x: 10, y: 30 });
    expect(snapToGrid({ x: 16, y: 24 }, 10)).toEqual({ x: 20, y: 20 });
    expect(snapToGrid({ x: 5, y: 5 }, 10)).toEqual({ x: 10, y: 10 });
  });

  it('should handle exact grid alignment', () => {
    expect(snapToGrid({ x: 20, y: 30 }, 10)).toEqual({ x: 20, y: 30 });
    expect(snapToGrid({ x: 100, y: 200 }, 50)).toEqual({ x: 100, y: 200 });
  });

  it('should handle zero coordinates', () => {
    const result1 = snapToGrid({ x: 0, y: 0 }, 10);
    expect(result1.x).toBe(0);
    expect(result1.y).toBe(0);
    
    const result2 = snapToGrid({ x: 3, y: -3 }, 10);
    expect(result2.x).toBe(0);
    // Math.round can produce -0, which equals 0 but fails deep equality
    expect(Math.abs(result2.y)).toBe(0);
  });

  it('should handle negative coordinates', () => {
    expect(snapToGrid({ x: -13, y: -27 }, 10)).toEqual({ x: -10, y: -30 });
    expect(snapToGrid({ x: -16, y: -24 }, 10)).toEqual({ x: -20, y: -20 });
  });

  it('should handle different grid sizes', () => {
    expect(snapToGrid({ x: 13, y: 27 }, 5)).toEqual({ x: 15, y: 25 });
    expect(snapToGrid({ x: 13, y: 27 }, 20)).toEqual({ x: 20, y: 20 });
    expect(snapToGrid({ x: 13, y: 27 }, 1)).toEqual({ x: 13, y: 27 });
  });

  it('should handle grid size of 1 (no snapping effect)', () => {
    expect(snapToGrid({ x: 13.7, y: 27.3 }, 1)).toEqual({ x: 14, y: 27 });
  });

  it('should handle fractional coordinates', () => {
    expect(snapToGrid({ x: 13.5, y: 27.5 }, 10)).toEqual({ x: 10, y: 30 });
    expect(snapToGrid({ x: 16.2, y: 23.8 }, 10)).toEqual({ x: 20, y: 20 });
  });

  it('should handle very large coordinates', () => {
    expect(snapToGrid({ x: 9999, y: 10003 }, 10)).toEqual({ x: 10000, y: 10000 });
  });

  it('should handle very small grid size', () => {
    expect(snapToGrid({ x: 10.3, y: 20.7 }, 0.5)).toEqual({ x: 10.5, y: 20.5 });
  });
});

describe('snapToGridIfEnabled', () => {
  beforeEach(() => {
    // Reset store to default state before each test
    store.setUI({
      activeTool: 'select',
      selection: null,
      grid: { size: 10, snap: true, visible: true },
      zoom: 1,
      pan: { x: 0, y: 0 },
      undoCount: 0,
      redoCount: 0,
      mousePos: { x: 0, y: 0 },
      angleSnap: 15,
      subSelection: null,
      editPoints: false
    });
  });

  it('should snap when grid.snap is true', () => {
    store.setUI({ grid: { size: 10, snap: true, visible: true } });
    expect(snapToGridIfEnabled({ x: 13, y: 27 })).toEqual({ x: 10, y: 30 });
  });

  it('should not snap when grid.snap is false', () => {
    store.setUI({ grid: { size: 10, snap: false, visible: true } });
    expect(snapToGridIfEnabled({ x: 13, y: 27 })).toEqual({ x: 13, y: 27 });
  });

  it('should use custom store when provided', () => {
    const customStore = {
      getState: () => ({
        ui: { grid: { size: 20, snap: true, visible: true } }
      })
    };
    expect(snapToGridIfEnabled({ x: 25, y: 35 }, customStore)).toEqual({ x: 20, y: 40 });
  });

  it('should respect grid size from store', () => {
    store.setUI({ grid: { size: 5, snap: true, visible: true } });
    expect(snapToGridIfEnabled({ x: 13, y: 27 })).toEqual({ x: 15, y: 25 });
  });
});

describe('snapAngle', () => {
  it('should snap angle to nearest 15-degree step by default', () => {
    // 0 degrees
    expect(snapAngle(0)).toBeCloseTo(0);
    // 10 degrees (0.1745 rad) → 15 degrees (0.2618 rad)
    expect(snapAngle(0.1745)).toBeCloseTo(0.2618, 3);
    // 20 degrees (0.349 rad) → 15 degrees
    expect(snapAngle(0.349)).toBeCloseTo(0.2618, 3);
    // 23 degrees (0.401 rad) → 30 degrees (0.5236 rad)
    expect(snapAngle(0.401)).toBeCloseTo(0.5236, 3);
  });

  it('should snap to 45-degree steps when specified', () => {
    // 20 degrees → 0 degrees
    expect(snapAngle(0.349, 45)).toBeCloseTo(0, 3);
    // 30 degrees → 45 degrees
    expect(snapAngle(0.5236, 45)).toBeCloseTo(0.7854, 3);
    // 60 degrees → 45 degrees
    expect(snapAngle(1.0472, 45)).toBeCloseTo(0.7854, 3);
  });

  it('should snap to 90-degree steps when specified', () => {
    // 40 degrees → 0 degrees
    expect(snapAngle(0.6981, 90)).toBeCloseTo(0, 3);
    // 50 degrees → 90 degrees (1.5708 rad)
    expect(snapAngle(0.8727, 90)).toBeCloseTo(1.5708, 3);
  });

  it('should handle negative angles', () => {
    // -10 degrees → wraps to 350 degrees → snaps to 345 degrees (closest 15° step)
    const result1 = snapAngle(-0.1745); // -10 degrees
    expect(result1).toBeCloseTo(6.0214, 3); // 345 degrees in radians
    
    // -20 degrees → wraps to 340 degrees → snaps to 345 degrees
    const result2 = snapAngle(-0.349); // -20 degrees
    expect(result2).toBeCloseTo(6.0214, 3); // 345 degrees in radians
  });

  it('should handle angles greater than 2π', () => {
    // 370 degrees (6.4577 rad) → 375 degrees → 15 degrees (0.2618 rad)
    expect(snapAngle(6.4577)).toBeCloseTo(0.2618, 3);
  });

  it('should handle exact step multiples', () => {
    // 90 degrees (1.5708 rad) → 90 degrees
    expect(snapAngle(1.5708)).toBeCloseTo(1.5708, 3);
    // 180 degrees (3.1416 rad) → 180 degrees
    expect(snapAngle(3.1416)).toBeCloseTo(3.1416, 3);
  });

  it('should handle 0 degrees', () => {
    expect(snapAngle(0)).toBeCloseTo(0, 3);
  });

  it('should handle 360 degrees (wrapped to 0)', () => {
    expect(snapAngle(2 * Math.PI)).toBeCloseTo(0, 3);
  });
});

describe('smartSnap', () => {
  beforeEach(() => {
    store.setUI({
      activeTool: 'select',
      selection: null,
      grid: { size: 10, snap: true, visible: true },
      zoom: 1,
      pan: { x: 0, y: 0 },
      undoCount: 0,
      redoCount: 0,
      mousePos: { x: 0, y: 0 },
      angleSnap: 15,
      subSelection: null,
      editPoints: false
    });
  });

  it('should grid-snap when no siblings nearby', () => {
    const result = smartSnap(13, 27, []);
    expect(result.x).toBe(10);
    expect(result.y).toBe(30);
    expect(result.guides).toEqual([]);
  });

  it('should align to sibling X when close enough', () => {
    const siblings = [[50, 100], [150, 200]];
    const result = smartSnap(53, 27, siblings, 8);
    expect(result.x).toBe(50); // Aligned to sibling X
    expect(result.y).toBe(30); // Grid-snapped
    expect(result.guides).toEqual([{ axis: 'x', value: 50 }]);
  });

  it('should align to sibling Y when close enough', () => {
    const siblings = [[50, 100], [150, 200]];
    const result = smartSnap(13, 103, siblings, 8);
    expect(result.x).toBe(10); // Grid-snapped
    expect(result.y).toBe(100); // Aligned to sibling Y
    expect(result.guides).toEqual([{ axis: 'y', value: 100 }]);
  });

  it('should align to both X and Y when close to siblings', () => {
    const siblings = [[50, 100], [150, 200]];
    const result = smartSnap(53, 103, siblings, 8);
    expect(result.x).toBe(50);
    expect(result.y).toBe(100);
    expect(result.guides).toEqual([
      { axis: 'x', value: 50 },
      { axis: 'y', value: 100 }
    ]);
  });

  it('should not align when siblings are beyond threshold', () => {
    const siblings = [[50, 100]];
    const result = smartSnap(13, 27, siblings, 8);
    expect(result.x).toBe(10); // Grid-snapped only
    expect(result.y).toBe(30);
    expect(result.guides).toEqual([]);
  });

  it('should round to integer when grid snap is disabled', () => {
    store.setUI({ grid: { size: 10, snap: false, visible: true } });
    const result = smartSnap(13.7, 27.3, []);
    expect(result.x).toBe(14); // Rounded
    expect(result.y).toBe(27);
    expect(result.guides).toEqual([]);
  });

  it('should choose closest sibling when multiple candidates', () => {
    const siblings = [[50, 100], [52, 105], [150, 200]];
    const result = smartSnap(53, 103, siblings, 8);
    // Grid snaps (53,103) → (50,100) first
    // Then finds sibling at exactly (50,100) - distance 0, so stays there
    expect(result.x).toBe(50);
    expect(result.y).toBe(100);
    expect(result.guides).toEqual([
      { axis: 'x', value: 50 },
      { axis: 'y', value: 100 }
    ]);
  });

  it('should handle empty siblings array', () => {
    const result = smartSnap(13, 27, [], 8);
    expect(result.x).toBe(10);
    expect(result.y).toBe(30);
    expect(result.guides).toEqual([]);
  });

  it('should handle custom threshold', () => {
    const siblings = [[50, 100]];
    // With threshold 20, should align
    const result1 = smartSnap(65, 115, siblings, 20);
    expect(result1.x).toBe(50);
    expect(result1.y).toBe(100);

    // With threshold 5, should not align
    const result2 = smartSnap(65, 115, siblings, 5);
    expect(result2.x).toBe(70); // Grid-snapped
    expect(result2.y).toBe(120);
    expect(result2.guides).toEqual([]);
  });

  it('should handle negative coordinates with siblings', () => {
    const siblings = [[-50, -100]];
    const result = smartSnap(-53, -103, siblings, 8);
    expect(result.x).toBe(-50);
    expect(result.y).toBe(-100);
    expect(result.guides).toEqual([
      { axis: 'x', value: -50 },
      { axis: 'y', value: -100 }
    ]);
  });

  it('should prioritize axis alignment over grid snap when within threshold', () => {
    const siblings = [[55, 105]];
    // Without siblings: would snap to 60, 100
    // With siblings at 55, 105 and threshold 8: should align to 55, 105
    const result = smartSnap(57, 103, siblings, 8);
    expect(result.x).toBe(55); // Aligned, not 60
    expect(result.y).toBe(105); // Aligned, not 100
  });
});
