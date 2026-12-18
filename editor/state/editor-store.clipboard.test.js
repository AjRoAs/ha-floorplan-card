import { describe, it, expect, beforeEach } from 'vitest';
import { store } from './editor-store.js';

const square = (x0, size = 200) => [[x0, 0], [x0 + size, 0], [x0 + size, size], [x0, size]];

beforeEach(() => {
  store.setConfig({
    rooms: [{ id: 'a', points: square(0) }, { id: 'b', points: square(200) }],
    doors: [], windows: [],
    entities: [{ entity_id: 'light.x', type: 'light', room: 'a', x: 50, z: 50 }],
    aesthetics: [
      { id: 'c1', type: 'chair', room: 'a', x: 0, z: 0, w: 20, d: 20 },
      { id: 'c2', type: 'chair', room: 'a', x: 30, z: 0, w: 20, d: 20 },
      { id: 'c3', type: 'chair', room: 'a', x: 150, z: 0, w: 20, d: 20 },
    ],
  });
  store.setUI({ selection: null, multiSelection: [], layerLocked: {} });
});

describe('clipboard', () => {
  it('pastes an entity into the room under the cursor with a fresh id', () => {
    store.setUI({ selection: { type: 'entity', index: 0, id: 'light.x' } });
    expect(store.copySelection()).toBe(1);
    store.pasteClipboard({ x: 300, y: 100 });
    const pasted = store.getState().config.entities[1];
    expect(pasted).toMatchObject({ entity_id: 'light.x_copy', room: 'b', x: 100, z: 100 });
  });

  it('pastes offset in place without a cursor', () => {
    store.setUI({ selection: { type: 'aesthetic', id: 'c1' } });
    store.copySelection();
    store.pasteClipboard();
    expect(store.getState().config.aesthetics.at(-1)).toMatchObject({ id: 'c1_copy', room: 'a', x: 20, z: 20 });
  });
});

describe('distribute', () => {
  it('spaces the middle item so gaps are equal', () => {
    store.setUI({ multiSelection: ['c1', 'c2', 'c3'].map((id) => ({ type: 'aesthetic', id })) });
    store.alignMultiSelection('distributeX');
    // span 0..170, widths 60 → gaps 55: c2 left edge at 75
    expect(store.getState().config.aesthetics[1].x).toBe(75);
  });
});

describe('lock and group', () => {
  it('locked items ignore nudge and delete; toggling twice unlocks', () => {
    store.setUI({ selection: { type: 'aesthetic', id: 'c1' } });
    store.toggleLockSelection();
    store.nudgeSelection(10, 0);
    store.deleteSelection();
    expect(store.getState().config.aesthetics[0]).toMatchObject({ id: 'c1', x: 0, locked: true });
    store.toggleLockSelection();
    expect('locked' in store.getState().config.aesthetics[0]).toBe(false);
  });

  it('groups a multi-selection and resolves its members, then ungroups', () => {
    const items = [{ type: 'aesthetic', id: 'c1' }, { type: 'entity', index: 0, id: 'light.x' }];
    store.setUI({ multiSelection: items });
    store.toggleGroupSelection();
    const g = store.getState().config.aesthetics[0].group;
    expect(g).toBeTruthy();
    expect(store.groupMembers(g)).toHaveLength(2);
    store.toggleGroupSelection();
    expect(store.groupMembers(g)).toHaveLength(0);
  });
});
