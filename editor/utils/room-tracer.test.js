import { describe, it, expect } from 'vitest';
import { traceRoom, orthogonalize } from './room-tracer.js';

/** White canvas with black wall rectangles [x0, y0, x1, y1) */
function plan(w, h, walls) {
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (const [x0, y0, x1, y1] of walls) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 3);
  }
  return { width: w, height: h, data };
}

const bbox = (poly) => ({
  minX: Math.min(...poly.map((p) => p[0])), maxX: Math.max(...poly.map((p) => p[0])),
  minY: Math.min(...poly.map((p) => p[1])), maxY: Math.max(...poly.map((p) => p[1])),
});

describe('traceRoom', () => {
  // Two rooms side by side; the shared wall has a 20 px door gap
  const img = plan(200, 150, [
    [10, 10, 190, 14], [10, 136, 190, 140], [10, 10, 14, 140], [186, 10, 190, 140],
    [98, 10, 102, 60], [98, 80, 102, 140],
  ]);

  it('outlines the clicked room up to the wall faces despite the door gap', () => {
    const poly = orthogonalize(traceRoom(img, { x: 50, y: 75 }));
    const b = bbox(poly);
    expect(b.minX).toBeCloseTo(14, -0.5);
    expect(b.maxX).toBeCloseTo(98, -0.5);
    expect(b.minY).toBeCloseTo(14, -0.5);
    expect(b.maxY).toBeCloseTo(136, -0.5);
    expect(poly.length).toBeLessThanOrEqual(8);
  });

  it('returns null on a wall pixel or an unbounded area', () => {
    expect(traceRoom(img, { x: 11, y: 75 })).toBeNull();
    expect(traceRoom(plan(100, 100, []), { x: 50, y: 50 })).toBeNull();
  });
});
