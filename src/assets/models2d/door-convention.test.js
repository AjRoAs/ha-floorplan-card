import { describe, it, expect } from 'vitest';
import { getDoorSymbol } from './doors.js';
import { evalCondition } from './renderer.js';
import { doorLeafAngle } from '../models3d/doors.js';

const W = 90;
const visible = (type, isOpen, swingOut) =>
  getDoorSymbol(type, W, 15).filter((s) => evalCondition(s.condition, { isOpen, swingOut }));

// Leaf tip of a 3D pivot (local x/z) for a hinge whose leaf points along ±x when closed
const tip3d = (isRight, swingOut, isOpen) => {
  const a = doorLeafAngle(isRight, swingOut, isOpen);
  const dir = isRight ? -1 : 1;
  return { x: dir * Math.cos(a), z: -dir * Math.sin(a) };
};

describe('door swing convention (2D symbol == editor == 3D)', () => {
  for (const [swingOut, sign] of [[false, -1], [true, 1]]) {
    const label = swingOut ? 'out → +y' : 'in → -y';

    it(`single door opens ${label} with the arc centred on the hinge`, () => {
      const shapes = visible('single', true, swingOut);
      const leaf = shapes.find((s) => s.type === 'rect');
      const arc = shapes.find((s) => s.type === 'arc');
      expect(Math.sign(leaf.y + leaf.h / 2)).toBe(sign);
      expect([arc.cx, arc.cy, arc.r]).toEqual([-W / 2, 0, W]);
      // arc goes from the closed tip (+x) to the open tip (±y)
      const ends = [arc.startAngle, arc.endAngle].map((d) => Math.round(Math.sin((d * Math.PI) / 180)));
      expect(ends).toContain(sign);
      expect(ends).toContain(0);
    });

    it(`3D leaves open to the same side (${label}), 90°`, () => {
      for (const isRight of [false, true]) {
        const t = tip3d(isRight, swingOut, true);
        expect(Math.round(t.z)).toBe(sign);
        expect(Math.abs(t.x)).toBeLessThan(1e-9);
        // closed leaf lies (almost) along the wall, tilted to the swing side
        const c = tip3d(isRight, swingOut, false);
        expect(Math.sign(c.z)).toBe(sign);
        expect(Math.abs(c.x)).toBeGreaterThan(0.95);
      }
    });

    it(`double door: both arcs on the swing side (${label})`, () => {
      const arcs = visible('double', true, swingOut).filter((s) => s.type === 'arc');
      expect(arcs).toHaveLength(2);
      expect(arcs.map((a) => a.cx).sort((a, b) => a - b)).toEqual([-W / 2, W / 2]);
      arcs.forEach((a) => {
        const mid = ((a.startAngle + a.endAngle) / 2) * (Math.PI / 180);
        expect(Math.sign(Math.round(Math.sin(mid) * 100))).toBe(sign);
      });
    });
  }
});
