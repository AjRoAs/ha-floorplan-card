import { describe, it, expect } from 'vitest';
import { scrubValue } from './number-scrub.js';

describe('scrubValue', () => {
  it('moves one step per pixel by default', () => {
    expect(scrubValue(10, 7)).toBe(17);
    expect(scrubValue(10, -4)).toBe(6);
  });

  it('shift is fine (10 px per step), ctrl is coarse (x10)', () => {
    expect(scrubValue(10, 25, { fine: true })).toBe(12);
    expect(scrubValue(10, 3, { coarse: true })).toBe(40);
  });

  it('respects fractional steps and clamps to min/max', () => {
    expect(scrubValue(0.8, 3, { step: 0.05, max: 1 })).toBe(0.95);
    expect(scrubValue(0.8, 10, { step: 0.05, max: 1 })).toBe(1);
    expect(scrubValue(5, -20, { min: 0 })).toBe(0);
  });
});
