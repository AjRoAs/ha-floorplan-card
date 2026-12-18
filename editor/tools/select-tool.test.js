import { describe, it, expect, beforeEach } from 'vitest';
import { store } from '../state/editor-store.js';
import { SelectTool, belongsToRoom } from './select-tool.js';

const square = (x0) => [[x0, 0], [x0 + 100, 0], [x0 + 100, 100], [x0, 100]];

describe('SelectTool._reassignRoom', () => {
  let tool;

  beforeEach(() => {
    store.setConfig({
      rooms: [{ id: 'a', points: square(0) }, { id: 'b', points: square(100) }],
      entities: [{ entity_id: 'light.x', type: 'light', room: 'a', x: 150, z: 40 }],
      aesthetics: [{ id: 'f1', type: 'chair', room: 'a', x: 130, z: 10, w: 20, d: 30 }],
    });
    tool = new SelectTool({ on() {}, off() {} }, null);
  });

  it('moves an entity that ends up in another room, keeping its absolute position', () => {
    tool._reassignRoom({ type: 'entity', index: 0, id: 'light.x' });
    expect(store.getState().config.entities[0]).toMatchObject({ room: 'b', x: 50, z: 40 });
  });

  it('uses the aesthetic centre to pick the room', () => {
    tool._reassignRoom({ type: 'aesthetic', id: 'f1' });
    expect(store.getState().config.aesthetics[0]).toMatchObject({ room: 'b', x: 30, z: 10 });
  });

  it('keeps items still inside their room untouched', () => {
    store.setConfig({ aesthetics: [{ id: 'f1', type: 'chair', room: 'a', x: 10, z: 10, w: 20, d: 30 }] });
    tool._reassignRoom({ type: 'aesthetic', id: 'f1' });
    expect(store.getState().config.aesthetics[0]).toMatchObject({ room: 'a', x: 10 });
  });
});

describe('SelectTool room move', () => {
  let tool;

  beforeEach(() => {
    store.setConfig({
      rooms: [{ id: 'a', points: square(0) }, { id: 'b', points: square(100) }],
      doors: [{ x: 50, z: 0, w: 80, rot: 0 }, { x: 150, z: 100, w: 80, rot: 0 }],
      windows: [],
      entities: [{ entity_id: 'light.x', type: 'light', room: 'a', x: 50, z: 50 }],
      aesthetics: [],
    });
    tool = new SelectTool({ on() {}, off() {}, scaleX: () => 1 }, null);
  });

  it('counts the room contents and carries only the openings on its walls', () => {
    const config = store.getState().config;
    tool._roomContents = tool._collectRoomContents(config, config.rooms[0]);
    expect(tool._roomContents.count).toBe(2);
    tool._translateRoom(config, 'a', 10, 20);
    const next = store.getState().config;
    expect(next.rooms[0].points[0]).toEqual([10, 20]);
    expect(next.doors[0]).toMatchObject({ x: 60, z: 20 });
    expect(next.doors[1]).toMatchObject({ x: 150, z: 100 });
    expect(next.entities[0]).toMatchObject({ x: 50, z: 50 });
  });

  it('cancelTransaction restores the pre-drag state without a redo entry', () => {
    const config = store.getState().config;
    store.beginTransaction();
    tool._translateRoom(config, 'a', 10, 0);
    store.cancelTransaction();
    expect(store.getState().config.rooms[0].points[0]).toEqual([0, 0]);
    expect(store.getState().ui.redoCount).toBe(0);
  });
});

describe('belongsToRoom (isolation)', () => {
  it('accepts the room contents and openings on its walls only', () => {
    const config = {
      rooms: [{ id: 'a', points: square(0) }, { id: 'b', points: square(100) }],
      doors: [{ x: 50, z: 0, rot: 0 }, { x: 150, z: 100, rot: 0 }],
      windows: [],
      entities: [{ room: 'a' }, { room: 'b' }],
      aesthetics: [{ id: 'f', room: 'a' }],
    };
    expect(belongsToRoom({ type: 'entity', index: 0 }, config, 'a')).toBe(true);
    expect(belongsToRoom({ type: 'entity', index: 1 }, config, 'a')).toBe(false);
    expect(belongsToRoom({ type: 'aesthetic', id: 'f' }, config, 'a')).toBe(true);
    expect(belongsToRoom({ type: 'door', index: 0 }, config, 'a')).toBe(true);
    expect(belongsToRoom({ type: 'door', index: 1 }, config, 'a')).toBe(false);
    expect(belongsToRoom({ type: 'room', id: 'a' }, config, 'a')).toBe(false);
  });
});
