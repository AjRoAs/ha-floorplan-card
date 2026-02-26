import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('./history.js', () => ({
  history: {
    pushState: vi.fn(),
    undo: vi.fn(() => null),
    redo: vi.fn(() => null),
    getUndoCount: vi.fn(() => 0),
    getRedoCount: vi.fn(() => 0),
  }
}));

vi.mock('../../src/i18n/index.js', () => ({
  t: (key, vars) => vars?.index != null ? 'Floor ' + vars.index : vars?.name ? vars.name + ' (copy)' : key
}));

import { EditorStore } from './editor-store.js';
import { history } from './history.js';
import { FLOOR_DEFAULTS } from '../constants.js';

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeRoom(id, name) {
  return { id, name: name || id, color: '#e2e8f0', points: [[0, 0], [100, 0], [100, 100], [0, 100]] };
}

function makeDoor(x, z) {
  return { x, z, w: 90, h: 210, rot: 0, swing: 'in' };
}

function makeWindow(x, z) {
  return { x, z, w: 150, h: 120, y: 90, rot: 0 };
}

function makeEntity(id, room) {
  return { entity_id: id, room, type: 'light', x: 50, z: 50 };
}

const BG_DEFAULT = {
  url: null, visible: true, opacity: 0.3,
  x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, locked: true
};

/** Set up a store with 2 floors, working set loaded from floor 0. */
function setupTwoFloors(store) {
  const rooms0 = [makeRoom('r1', 'Room 1')];
  const doors0 = [makeDoor(100, 0)];
  const windows0 = [makeWindow(50, 100)];
  const entities0 = [makeEntity('light.r1', 'r1')];

  store.state.config.floors = [
    { id: 0, name: 'Ground', elevation: 0, height: 300, rooms: rooms0, doors: doors0, windows: windows0, entities: entities0, backgroundImage: { ...BG_DEFAULT } },
    { id: 1, name: 'First', elevation: 300, height: 300, rooms: [makeRoom('r2', 'Room 2')], doors: [], windows: [], entities: [], backgroundImage: { ...BG_DEFAULT } }
  ];
  store.state.config.levels = 2;
  store.state.config.rooms = rooms0;
  store.state.config.doors = doors0;
  store.state.config.windows = windows0;
  store.state.config.entities = entities0;
  store.state.ui.currentFloorIndex = 0;
}

/** Collect 'change' event detail.type values. */
function trackEvents(store) {
  const events = [];
  store.addEventListener('change', (e) => events.push(e.detail.type));
  return events;
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('EditorStore', () => {
  let store;

  beforeEach(() => {
    store = new EditorStore();
    vi.clearAllMocks();
  });

  // ── getState / constructor defaults ──────────────────────────────────────

  describe('getState / constructor defaults', () => {
    it('should have empty arrays for rooms, doors, windows, entities', () => {
      const { config } = store.getState();
      expect(config.rooms).toEqual([]);
      expect(config.doors).toEqual([]);
      expect(config.windows).toEqual([]);
      expect(config.entities).toEqual([]);
    });

    it('should have levels=1 and empty floors', () => {
      const { config } = store.getState();
      expect(config.levels).toBe(1);
      expect(config.floors).toEqual([]);
    });

    it('should have default UI state', () => {
      const { ui } = store.getState();
      expect(ui.activeTool).toBeNull();
      expect(ui.selection).toBeNull();
      expect(ui.multiSelection).toEqual([]);
      expect(ui.multiSubSelection).toEqual([]);
      expect(ui.sidebarTab).toBe('properties');
    });

    it('should start configRevision at 0', () => {
      expect(store.configRevision).toBe(0);
    });

    it('should have default grid settings', () => {
      const { ui } = store.getState();
      expect(ui.grid).toEqual({ size: 10, snap: true, visible: true });
    });
  });

  // ── setConfig ────────────────────────────────────────────────────────────

  describe('setConfig', () => {
    it('should update config title', () => {
      store.setConfig({ title: 'My House' });
      expect(store.getState().config.title).toBe('My House');
    });

    it('should update rooms array', () => {
      const rooms = [makeRoom('living', 'Living')];
      store.setConfig({ rooms });
      expect(store.getState().config.rooms).toEqual(rooms);
    });

    it('should increment configRevision', () => {
      expect(store.configRevision).toBe(0);
      store.setConfig({ title: 'A' });
      expect(store.configRevision).toBe(1);
      store.setConfig({ title: 'B' });
      expect(store.configRevision).toBe(2);
    });

    it('should dispatch change event with type config', () => {
      const events = trackEvents(store);
      store.setConfig({ title: 'Test' });
      expect(events).toContain('config');
    });

    it('should filter out unknown keys', () => {
      store.setConfig({ title: 'OK', unknownKey: 123, anotherBad: true });
      expect(store.getState().config.title).toBe('OK');
      expect(store.getState().config).not.toHaveProperty('unknownKey');
      expect(store.getState().config).not.toHaveProperty('anotherBad');
    });

    it('should warn on unknown keys', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      store.setConfig({ badKey: 42 });
      expect(warnSpy).toHaveBeenCalledWith('[EditorStore] Ignoring unknown config key:', 'badKey');
      warnSpy.mockRestore();
    });

    it('should sync working set to floor when floors exist', () => {
      setupTwoFloors(store);
      const newRoom = makeRoom('r3', 'Room 3');
      store.setConfig({ rooms: [makeRoom('r1', 'Room 1'), newRoom] });
      // After setConfig with rooms, _syncWorkingSetToFloor copies working set into current floor
      expect(store.state.config.floors[0].rooms).toHaveLength(2);
    });

    it('should ensure floors have backgroundImage when floors key is set', () => {
      const floor = { id: 0, name: 'F0', elevation: 0, height: 300, rooms: [], doors: [], windows: [], entities: [] };
      store.setConfig({ floors: [floor] });
      expect(store.state.config.floors[0].backgroundImage).toBeDefined();
      expect(store.state.config.floors[0].backgroundImage.visible).toBe(true);
    });

    it('should reset floor index when replaced floors array is shorter', () => {
      setupTwoFloors(store);
      store.state.ui.currentFloorIndex = 1;
      const singleFloor = { id: 0, name: 'Only', elevation: 0, height: 300, rooms: [], doors: [], windows: [], entities: [] };
      store.setConfig({ floors: [singleFloor] });
      // currentFloorIndex was 1, but now only 1 floor → reset to 0
      expect(store.state.ui.currentFloorIndex).toBe(0);
    });
  });

  // ── setUI ────────────────────────────────────────────────────────────────

  describe('setUI', () => {
    it('should update UI fields', () => {
      store.setUI({ activeTool: 'room', zoom: 2 });
      const { ui } = store.getState();
      expect(ui.activeTool).toBe('room');
      expect(ui.zoom).toBe(2);
    });

    it('should dispatch change event with type ui', () => {
      const events = trackEvents(store);
      store.setUI({ activeTool: 'select' });
      expect(events).toContain('ui');
    });

    it('should NOT increment configRevision', () => {
      const before = store.configRevision;
      store.setUI({ activeTool: 'door' });
      store.setUI({ zoom: 5 });
      expect(store.configRevision).toBe(before);
    });
  });

  // ── mergeConfig ──────────────────────────────────────────────────────────

  describe('mergeConfig', () => {
    it('should add new rooms by id without duplicates', () => {
      store.setConfig({ rooms: [makeRoom('r1', 'Room 1')] });
      store.mergeConfig({ rooms: [makeRoom('r1', 'Duplicate'), makeRoom('r2', 'Room 2')] });
      const rooms = store.getState().config.rooms;
      expect(rooms).toHaveLength(2);
      expect(rooms[0].id).toBe('r1');
      expect(rooms[1].id).toBe('r2');
    });

    it('should append doors, windows, entities', () => {
      store.setConfig({ doors: [makeDoor(0, 0)], windows: [makeWindow(0, 0)], entities: [makeEntity('e1', 'r1')] });
      store.mergeConfig({ doors: [makeDoor(50, 50)], windows: [makeWindow(50, 50)], entities: [makeEntity('e2', 'r1')] });
      expect(store.getState().config.doors).toHaveLength(2);
      expect(store.getState().config.windows).toHaveLength(2);
      expect(store.getState().config.entities).toHaveLength(2);
    });

    it('should handle empty imported config', () => {
      store.setConfig({ rooms: [makeRoom('r1')] });
      store.mergeConfig({});
      expect(store.getState().config.rooms).toHaveLength(1);
    });

    it('should read from imported floors[0] when present', () => {
      store.mergeConfig({ floors: [{ rooms: [makeRoom('imported')], doors: [], windows: [], entities: [] }] });
      expect(store.getState().config.rooms).toHaveLength(1);
      expect(store.getState().config.rooms[0].id).toBe('imported');
    });
  });

  // ── Multi-floor: addFloor ────────────────────────────────────────────────

  describe('addFloor', () => {
    it('should create a new floor and increment levels', () => {
      store.addFloor();
      expect(store.state.config.floors).toHaveLength(2); // floor0 (migrated) + floor1
      expect(store.state.config.levels).toBe(2);
    });

    it('should switch to the new floor', () => {
      store.addFloor();
      expect(store.state.ui.currentFloorIndex).toBe(1);
      expect(store.state.ui.selection).toBeNull();
    });

    it('should migrate existing flat data into floors[0]', () => {
      store.setConfig({ rooms: [makeRoom('living', 'Living')] });
      vi.clearAllMocks(); // reset history mock call count
      store.addFloor();
      expect(store.state.config.floors[0].rooms).toHaveLength(1);
      expect(store.state.config.floors[0].rooms[0].id).toBe('living');
    });

    it('should push history before adding', () => {
      store.addFloor();
      expect(history.pushState).toHaveBeenCalled();
    });
  });

  // ── Multi-floor: removeFloor ─────────────────────────────────────────────

  describe('removeFloor', () => {
    it('should do nothing when only one floor remains', () => {
      store.addFloor();
      // Now 2 floors. Remove one → collapses to flat
      store.removeFloor(1);
      // Now in flat mode (floors=[]). Try remove again → no-op
      expect(store.state.config.floors).toEqual([]);
      vi.clearAllMocks();
      store.removeFloor(0);
      expect(history.pushState).not.toHaveBeenCalled();
    });

    it('should remove a floor and re-index ids', () => {
      // Build 3 floors
      store.addFloor(); // floors[0], floors[1]
      store.addFloor(); // floors[2] — now 3 floors, current=2
      expect(store.state.config.floors).toHaveLength(3);

      store.removeFloor(0);
      // After removing floor 0, 2 floors left. But 2 floors → no collapse.
      expect(store.state.config.floors).toHaveLength(2);
      expect(store.state.config.floors[0].id).toBe(0);
      expect(store.state.config.floors[1].id).toBe(1);
    });

    it('should collapse to flat mode when only 1 floor left', () => {
      setupTwoFloors(store);
      store.removeFloor(1);
      expect(store.state.config.floors).toEqual([]);
      expect(store.state.config.levels).toBe(1);
      expect(store.state.ui.currentFloorIndex).toBe(0);
    });

    it('should adjust currentFloorIndex if removed floor was active', () => {
      store.addFloor();
      store.addFloor(); // 3 floors, current = 2
      expect(store.state.ui.currentFloorIndex).toBe(2);
      store.removeFloor(2);
      // floors now has 2 entries, currentFloorIndex clamped
      expect(store.state.ui.currentFloorIndex).toBeLessThan(2);
    });
  });

  // ── Multi-floor: duplicateFloor ──────────────────────────────────────────

  describe('duplicateFloor', () => {
    it('should deep copy rooms, doors, windows, entities', () => {
      setupTwoFloors(store);
      store.duplicateFloor(0);
      const dup = store.state.config.floors[2];
      expect(dup.rooms).toHaveLength(1);
      expect(dup.doors).toHaveLength(1);
      expect(dup.windows).toHaveLength(1);
      expect(dup.entities).toHaveLength(1);
    });

    it('should add suffix to room IDs to avoid duplicates', () => {
      setupTwoFloors(store);
      store.duplicateFloor(0);
      const dup = store.state.config.floors[2];
      expect(dup.rooms[0].id).toBe('r1_f2');
    });

    it('should switch to the duplicated floor', () => {
      setupTwoFloors(store);
      store.duplicateFloor(0);
      expect(store.state.ui.currentFloorIndex).toBe(2);
      expect(store.state.config.levels).toBe(3);
    });
  });

  // ── Multi-floor: setCurrentFloor ─────────────────────────────────────────

  describe('setCurrentFloor', () => {
    it('should load new floor data into working set', () => {
      setupTwoFloors(store);
      store.setCurrentFloor(1);
      expect(store.state.config.rooms).toHaveLength(1);
      expect(store.state.config.rooms[0].id).toBe('r2');
    });

    it('should clear selection on floor switch', () => {
      setupTwoFloors(store);
      store.state.ui.selection = { type: 'room', id: 'r1' };
      store.setCurrentFloor(1);
      expect(store.state.ui.selection).toBeNull();
      expect(store.state.ui.multiSelection).toEqual([]);
    });

    it('should do nothing if same index', () => {
      setupTwoFloors(store);
      const events = trackEvents(store);
      store.setCurrentFloor(0);
      // setCurrentFloor returns early for same index — only setUI/history events possible, no 'config' from it
      expect(events.filter(t => t === 'config')).toHaveLength(0);
    });

    it('should do nothing if out of bounds', () => {
      setupTwoFloors(store);
      const events = trackEvents(store);
      store.setCurrentFloor(99);
      store.setCurrentFloor(-1);
      expect(events).toHaveLength(0);
    });
  });

  // ── Multi-floor: setFloorProperties ──────────────────────────────────────

  describe('setFloorProperties', () => {
    it('should update name, elevation, height', () => {
      setupTwoFloors(store);
      store.setFloorProperties(0, { name: 'Basement', elevation: -300, height: 250 });
      const floor = store.state.config.floors[0];
      expect(floor.name).toBe('Basement');
      expect(floor.elevation).toBe(-300);
      expect(floor.height).toBe(250);
    });

    it('should no-op when no floors exist', () => {
      const events = trackEvents(store);
      store.setFloorProperties(0, { name: 'X' });
      expect(events).toHaveLength(0);
    });
  });

  // ── Multi-floor: getFloors ───────────────────────────────────────────────

  describe('getFloors', () => {
    it('should return empty array in flat mode', () => {
      expect(store.getFloors()).toEqual([]);
    });

    it('should return synced floors array', () => {
      setupTwoFloors(store);
      // Modify working set
      store.state.config.rooms.push(makeRoom('r3', 'Room 3'));
      const floors = store.getFloors();
      // getFloors syncs before returning → floor 0 should have 2 rooms
      expect(floors[0].rooms).toHaveLength(2);
      expect(floors).toHaveLength(2);
    });
  });

  // ── Multi-floor: _ensureMultiFloor ───────────────────────────────────────

  describe('_ensureMultiFloor', () => {
    it('should migrate flat data to floors[0] on first call', () => {
      store.setConfig({ rooms: [makeRoom('r1')] });
      store._ensureMultiFloor();
      expect(store.state.config.floors).toHaveLength(1);
      expect(store.state.config.floors[0].rooms).toHaveLength(1);
      expect(store.state.config.floors[0].rooms[0].id).toBe('r1');
    });

    it('should be a no-op if already multi-floor', () => {
      setupTwoFloors(store);
      const floorsBefore = store.state.config.floors.length;
      store._ensureMultiFloor();
      expect(store.state.config.floors).toHaveLength(floorsBefore);
    });
  });

  // ── deleteSelection ──────────────────────────────────────────────────────

  describe('deleteSelection', () => {
    it('should delete a selected room', () => {
      store.setConfig({ rooms: [makeRoom('r1'), makeRoom('r2')] });
      store.setUI({ selection: { type: 'room', id: 'r1' } });
      store.deleteSelection();
      expect(store.getState().config.rooms).toHaveLength(1);
      expect(store.getState().config.rooms[0].id).toBe('r2');
    });

    it('should delete a selected door', () => {
      store.setConfig({ doors: [makeDoor(0, 0), makeDoor(100, 0)] });
      store.setUI({ selection: { type: 'door', index: 0 } });
      store.deleteSelection();
      expect(store.getState().config.doors).toHaveLength(1);
    });

    it('should delete a selected window', () => {
      store.setConfig({ windows: [makeWindow(0, 0)] });
      store.setUI({ selection: { type: 'window', index: 0 } });
      store.deleteSelection();
      expect(store.getState().config.windows).toHaveLength(0);
    });

    it('should delete a selected entity by index', () => {
      store.setConfig({ entities: [makeEntity('e1', 'r1'), makeEntity('e2', 'r1')] });
      store.setUI({ selection: { type: 'entity', index: 0 } });
      store.deleteSelection();
      expect(store.getState().config.entities).toHaveLength(1);
      expect(store.getState().config.entities[0].entity_id).toBe('e2');
    });

    it('should respect layerLocked for structure (rooms)', () => {
      store.setConfig({ rooms: [makeRoom('r1')] });
      store.setUI({ selection: { type: 'room', id: 'r1' }, layerLocked: { structure: true } });
      store.deleteSelection();
      expect(store.getState().config.rooms).toHaveLength(1);
    });

    it('should respect layerLocked for openings (doors/windows)', () => {
      store.setConfig({ doors: [makeDoor(0, 0)] });
      store.setUI({ selection: { type: 'door', index: 0 }, layerLocked: { openings: true } });
      store.deleteSelection();
      expect(store.getState().config.doors).toHaveLength(1);
    });

    it('should respect layerLocked for entities', () => {
      store.setConfig({ entities: [makeEntity('e1', 'r1')] });
      store.setUI({ selection: { type: 'entity', index: 0 }, layerLocked: { entities: true } });
      store.deleteSelection();
      expect(store.getState().config.entities).toHaveLength(1);
    });

    it('should clear selection after delete', () => {
      store.setConfig({ rooms: [makeRoom('r1')] });
      store.setUI({ selection: { type: 'room', id: 'r1' } });
      store.deleteSelection();
      expect(store.getState().ui.selection).toBeNull();
    });
  });

  // ── duplicateSelection ───────────────────────────────────────────────────

  describe('duplicateSelection', () => {
    it('should duplicate a selected room with offset', () => {
      const room = makeRoom('r1', 'Living');
      store.setConfig({ rooms: [room] });
      store.setUI({ selection: { type: 'room', id: 'r1' } });
      store.duplicateSelection();
      const rooms = store.getState().config.rooms;
      expect(rooms).toHaveLength(2);
      expect(rooms[1].id).toContain('r1_copy');
      // Points should be offset by 20
      expect(rooms[1].points[0][0]).toBe(room.points[0][0] + 20);
      expect(rooms[1].points[0][1]).toBe(room.points[0][1] + 20);
    });

    it('should duplicate a selected entity with unique ID', () => {
      store.setConfig({ entities: [makeEntity('light.r1', 'r1')] });
      store.setUI({ selection: { type: 'entity', index: 0 } });
      store.duplicateSelection();
      const entities = store.getState().config.entities;
      expect(entities).toHaveLength(2);
      expect(entities[1].entity_id).toContain('light.r1_copy');
      expect(entities[1].x).toBe(70); // 50 + 20
    });

    it('should do nothing when no selection', () => {
      store.setUI({ selection: null });
      store.duplicateSelection();
      expect(store.getState().config.rooms).toEqual([]);
    });
  });

  // ── Multi-selection ──────────────────────────────────────────────────────

  describe('Multi-selection', () => {
    it('should add item to multiSelection', () => {
      const item = { type: 'room', id: 'r1' };
      store.addToMultiSelection(item);
      expect(store.getState().ui.multiSelection).toHaveLength(1);
      expect(store.getState().ui.multiSelection[0]).toEqual(item);
    });

    it('should not add duplicate to multiSelection', () => {
      const item = { type: 'room', id: 'r1' };
      store.addToMultiSelection(item);
      store.addToMultiSelection(item);
      expect(store.getState().ui.multiSelection).toHaveLength(1);
    });

    it('should remove item from multiSelection', () => {
      const item = { type: 'room', id: 'r1' };
      store.addToMultiSelection(item);
      store.removeFromMultiSelection(item);
      expect(store.getState().ui.multiSelection).toHaveLength(0);
    });

    it('should toggle multiSelection (add then remove)', () => {
      const item = { type: 'room', id: 'r1' };
      store.toggleMultiSelection(item);
      expect(store.getState().ui.multiSelection).toHaveLength(1);
      store.toggleMultiSelection(item);
      expect(store.getState().ui.multiSelection).toHaveLength(0);
    });

    it('should clear multiSelection', () => {
      store.addToMultiSelection({ type: 'room', id: 'r1' });
      store.addToMultiSelection({ type: 'door', index: 0 });
      store.clearMultiSelection();
      expect(store.getState().ui.multiSelection).toEqual([]);
    });

    it('should report presence via isInMultiSelection', () => {
      const item = { type: 'room', id: 'r1' };
      expect(store.isInMultiSelection(item)).toBe(false);
      store.addToMultiSelection(item);
      expect(store.isInMultiSelection(item)).toBe(true);
    });

    it('should delete all selected items via deleteMultiSelection', () => {
      store.setConfig({
        rooms: [makeRoom('r1'), makeRoom('r2')],
        doors: [makeDoor(0, 0), makeDoor(50, 0)],
        windows: [],
        entities: []
      });
      store.setMultiSelection([
        { type: 'room', id: 'r1' },
        { type: 'door', index: 1 }
      ]);
      store.deleteMultiSelection();
      expect(store.getState().config.rooms).toHaveLength(1);
      expect(store.getState().config.rooms[0].id).toBe('r2');
      expect(store.getState().config.doors).toHaveLength(1);
    });

    it('should respect layerLocked in deleteMultiSelection', () => {
      store.setConfig({ rooms: [makeRoom('r1')], doors: [], windows: [], entities: [] });
      store.setUI({ layerLocked: { structure: true, openings: false, entities: false } });
      store.setMultiSelection([{ type: 'room', id: 'r1' }]);
      store.deleteMultiSelection();
      // Room should NOT be deleted because structure is locked
      expect(store.getState().config.rooms).toHaveLength(1);
    });

    it('should duplicate multiple items via duplicateMultiSelection', () => {
      store.setConfig({
        rooms: [makeRoom('r1', 'Living')],
        doors: [makeDoor(0, 0)],
        windows: [],
        entities: []
      });
      store.duplicateMultiSelection([
        { type: 'room', id: 'r1' },
        { type: 'door', index: 0 }
      ]);
      expect(store.getState().config.rooms).toHaveLength(2);
      expect(store.getState().config.doors).toHaveLength(2);
    });
  });

  // ── Multi-sub-selection ──────────────────────────────────────────────────

  describe('Multi-sub-selection', () => {
    it('should add item to multiSubSelection', () => {
      const item = { kind: 'vertex', roomId: 'r1', index: 0 };
      store.addToMultiSubSelection(item);
      expect(store.getState().ui.multiSubSelection).toHaveLength(1);
    });

    it('should not add duplicate to multiSubSelection', () => {
      const item = { kind: 'vertex', roomId: 'r1', index: 0 };
      store.addToMultiSubSelection(item);
      store.addToMultiSubSelection(item);
      expect(store.getState().ui.multiSubSelection).toHaveLength(1);
    });

    it('should remove matching item from multiSubSelection', () => {
      const item = { kind: 'vertex', roomId: 'r1', index: 0 };
      store.addToMultiSubSelection(item);
      store.removeFromMultiSubSelection(item);
      expect(store.getState().ui.multiSubSelection).toHaveLength(0);
    });

    it('should toggle multiSubSelection', () => {
      const item = { kind: 'wall', roomId: 'r1', index: 2 };
      store.toggleMultiSubSelection(item);
      expect(store.getState().ui.multiSubSelection).toHaveLength(1);
      store.toggleMultiSubSelection(item);
      expect(store.getState().ui.multiSubSelection).toHaveLength(0);
    });

    it('should clear multiSubSelection', () => {
      store.addToMultiSubSelection({ kind: 'vertex', roomId: 'r1', index: 0 });
      store.addToMultiSubSelection({ kind: 'vertex', roomId: 'r1', index: 1 });
      store.clearMultiSubSelection();
      expect(store.getState().ui.multiSubSelection).toEqual([]);
    });

    it('should check presence via isInMultiSubSelection', () => {
      const item = { kind: 'vertex', roomId: 'r1', index: 0 };
      expect(store.isInMultiSubSelection(item)).toBe(false);
      store.addToMultiSubSelection(item);
      expect(store.isInMultiSubSelection(item)).toBe(true);
    });
  });

  // ── History ──────────────────────────────────────────────────────────────

  describe('History', () => {
    it('should call history.pushState on pushHistory', () => {
      store.pushHistory();
      expect(history.pushState).toHaveBeenCalledWith(store.state.config);
    });

    it('should restore config and increment configRevision on undo', () => {
      const previousConfig = { title: 'Old', rooms: [], doors: [], windows: [], entities: [], levels: 1, floors: [], north_offset: 0, scale_factor: 1 };
      history.undo.mockReturnValueOnce(previousConfig);
      const revBefore = store.configRevision;
      store.undo();
      expect(store.state.config).toBe(previousConfig);
      expect(store.configRevision).toBe(revBefore + 1);
    });

    it('should dispatch change event on undo', () => {
      history.undo.mockReturnValueOnce({ title: 'Undone' });
      const events = trackEvents(store);
      store.undo();
      expect(events).toContain('config');
    });

    it('should do nothing when history.undo returns null', () => {
      history.undo.mockReturnValueOnce(null);
      const revBefore = store.configRevision;
      store.undo();
      expect(store.configRevision).toBe(revBefore);
    });

    it('should restore config and increment configRevision on redo', () => {
      const nextConfig = { title: 'Redone', rooms: [] };
      history.redo.mockReturnValueOnce(nextConfig);
      const revBefore = store.configRevision;
      store.redo();
      expect(store.state.config).toBe(nextConfig);
      expect(store.configRevision).toBe(revBefore + 1);
    });

    it('should dispatch change event on redo', () => {
      history.redo.mockReturnValueOnce({ title: 'Redone' });
      const events = trackEvents(store);
      store.redo();
      expect(events).toContain('config');
    });

    it('should do nothing when history.redo returns null', () => {
      history.redo.mockReturnValueOnce(null);
      const revBefore = store.configRevision;
      store.redo();
      expect(store.configRevision).toBe(revBefore);
    });
  });

  // ── configRevision ───────────────────────────────────────────────────────

  describe('configRevision', () => {
    it('should increment on setConfig', () => {
      store.setConfig({ title: 'A' });
      expect(store.configRevision).toBe(1);
      store.setConfig({ title: 'B' });
      expect(store.configRevision).toBe(2);
    });

    it('should increment on undo', () => {
      history.undo.mockReturnValueOnce({ title: 'Old' });
      store.undo();
      expect(store.configRevision).toBe(1);
    });

    it('should increment on redo', () => {
      history.redo.mockReturnValueOnce({ title: 'Next' });
      store.redo();
      expect(store.configRevision).toBe(1);
    });

    it('should NOT increment on setUI', () => {
      store.setUI({ activeTool: 'room' });
      store.setUI({ zoom: 3 });
      store.setUI({ activeTool: 'select' });
      expect(store.configRevision).toBe(0);
    });
  });

  // ── Misc methods ─────────────────────────────────────────────────────────

  describe('Miscellaneous', () => {
    it('should set mouse position and dispatch mousepos event', () => {
      let captured = null;
      store.addEventListener('mousepos', (e) => { captured = e.detail; });
      store.setMousePos({ x: 42, y: 99 });
      expect(store.state.ui.mousePos).toEqual({ x: 42, y: 99 });
      expect(captured).toEqual({ x: 42, y: 99 });
    });

    it('should update background image and persist to floor in multi-floor mode', () => {
      setupTwoFloors(store);
      store.setBackgroundImage({ opacity: 0.5, url: 'test.png' });
      expect(store.state.ui.backgroundImage.opacity).toBe(0.5);
      expect(store.state.config.floors[0].backgroundImage.opacity).toBe(0.5);
    });

    it('should set active tool via setActiveTool', () => {
      store.setActiveTool('room');
      expect(store.getState().ui.activeTool).toBe('room');
    });

    it('should report isMultiFloor correctly', () => {
      expect(store.isMultiFloor).toBe(false);
      setupTwoFloors(store);
      expect(store.isMultiFloor).toBe(true);
    });
  });
});
