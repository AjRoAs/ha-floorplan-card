import { describe, it, expect, beforeAll } from 'vitest';
import { store } from '../../state/editor-store.js';
import { EntityLayer, spriteTypeFor } from './entity-layer.js';

const fakeLayer = { add() {}, batchDraw() {} };

// jsdom has no 2D canvas; Konva only needs the calls to exist to build nodes
beforeAll(() => {
  const ctx = new Proxy({}, {
    get: (_, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) })
      : k === 'measureText' ? () => ({ width: 10 }) : () => {}),
    set: () => true,
  });
  HTMLCanvasElement.prototype.getContext = () => ctx;
});

describe('EntityLayer node reuse', () => {
  it('rebuilds only the entity whose data changed', () => {
    store.setConfig({
      rooms: [{ id: 'a', points: [[0, 0], [300, 0], [300, 300], [0, 300]] }],
      entities: [
        { entity_id: 'light.a', type: 'light', room: 'a', x: 50, z: 50 },
        { entity_id: 'fan.b', type: 'fan', room: 'a', x: 150, z: 50 },
      ],
    });
    const layer = new EntityLayer(fakeLayer);
    const [a1, b1] = layer.group.getChildren();

    store.setConfig({ entities: [
      { entity_id: 'light.a', type: 'light', room: 'a', x: 60, z: 50 },
      { entity_id: 'fan.b', type: 'fan', room: 'a', x: 150, z: 50 },
    ] });
    const [a2, b2] = layer.group.getChildren();

    expect(layer.group.getChildren()).toHaveLength(2);
    expect(b2).toBe(b1);
    expect(a2).not.toBe(a1);
    expect(a2.x()).toBe(60);
    layer.destroy();
  });

  it('maps light fixtures to their variant sprite', () => {
    expect(spriteTypeFor({ type: 'light', light_type: 'strip' })).toBe('light_strip');
    expect(spriteTypeFor({ type: 'light', light_type: 'bulb' })).toBe('light');
    expect(spriteTypeFor({ type: 'fan' })).toBe('fan');
  });
});
