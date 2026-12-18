import { describe, it, expect } from 'vitest';
import { resizeFromEnd } from './length-handles.js';

describe('resizeFromEnd', () => {
  const geom = { cx: 100, cy: 50, angle: 0, length: 80 };

  it('moves only the dragged end; the opposite end stays fixed', () => {
    // right end dragged from x=140 to x=160: left end stays at 60
    expect(resizeFromEnd(geom, 1, { x: 160, y: 70 })).toEqual({ cx: 110, cy: 50, length: 100 });
    expect(resizeFromEnd(geom, -1, { x: 40, y: 0 })).toEqual({ cx: 90, cy: 50, length: 100 });
  });

  it('works along a rotated axis and enforces a minimum length', () => {
    const vertical = { cx: 0, cy: 0, angle: Math.PI / 2, length: 100 };
    const r = resizeFromEnd(vertical, 1, { x: 30, y: 70 });
    expect(r.length).toBe(120);
    expect(r.cy).toBeCloseTo(10);
    expect(resizeFromEnd(geom, 1, { x: 0, y: 50 }).length).toBe(20);
  });
});
