import { describe, it, expect } from 'vitest';
import { updateLightsState } from './LightingManager.js';

describe('presence zones in 3D', () => {
  it('raise the floor glow while the linked sensor is on', () => {
    const zone = (entityId) => ({ userData: { presenceZone: true, entityId }, children: [{ material: { opacity: 0 } }] });
    const on = zone('binary_sensor.desk');
    const off = zone('binary_sensor.sofa');
    const view = {
      config: { entities: [] },
      entities: { 'binary_sensor.desk': { state: 'on' }, 'binary_sensor.sofa': { state: 'off' } },
      lightsMap: {},
      meshes: [on, off, { userData: { type: 'aesthetic' } }],
    };
    updateLightsState(view);
    expect(on.children[0].material.opacity).toBeGreaterThan(off.children[0].material.opacity);
  });
});
