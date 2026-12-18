import { describe, it, expect } from 'vitest';
import { cameraYaw } from './entities.js';
import { getCameraDirection } from '../../utils/cameraDirection.js';

// Three.js rotation.y = θ maps local (x, z) to (x cosθ + z sinθ, -x sinθ + z cosθ)
const rotY = (θ, [x, z]) => [x * Math.cos(θ) + z * Math.sin(θ), -x * Math.sin(θ) + z * Math.cos(θ)];
// SVG/Konva rotate(deg) with y down maps local (x, y) to (x cos - y sin, x sin + y cos)
const rot2d = (deg, [x, y]) => {
  const r = (deg * Math.PI) / 180;
  return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
};
const close = (a, b) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));

describe('rotation convention: 2D rotate(rot) == 3D rotation.y = -rot', () => {
  for (const deg of [0, 30, 90, 135, 180, 270]) {
    it(`local axes match at ${deg}°`, () => {
      const θ = -(deg * Math.PI) / 180;
      close(rotY(θ, [1, 0]), rot2d(deg, [1, 0]));
      close(rotY(θ, [0, -1]), rot2d(deg, [0, -1])); // back side (-y / -z)
    });
  }
});

describe('camera direction: 3D model == 2D/editor/Pixel FOV wedge', () => {
  const cases = [
    { rot: 0 }, { rot: 90 }, { rot: 225 },
    { target_offset: { x: 100, z: 0 } }, { target_offset: { x: -40, z: 70 } },
  ];
  for (const ent of cases) {
    it(JSON.stringify(ent), () => {
      const { angleRad } = getCameraDirection(ent, 0, 0, { invertZ: true });
      const wedge = [Math.cos(angleRad), -Math.sin(angleRad)];
      close(rotY(cameraYaw(angleRad), [0, 1]), wedge); // model forward = local +z
    });
  }

  it('rot 90 points to +x (clockwise from north)', () => {
    const { angleRad } = getCameraDirection({ rot: 90 }, 0, 0, { invertZ: true });
    close([Math.cos(angleRad), -Math.sin(angleRad)], [1, 0]);
  });
});
