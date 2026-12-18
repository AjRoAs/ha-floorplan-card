// Simple reactive store using EventTarget
import { history } from './history.js';
import { reattachOpenings } from '../utils/wall-detector.js';
import { buildRoomBoundsMap, findContainingRoom } from '../utils/geometry.js';
import { FLOOR_DEFAULTS } from '../constants.js';
import { t } from '../../src/i18n/index.js';

const DEFAULT_BACKGROUND_IMAGE = {
  url: null,
  visible: true,
  opacity: 0.3,
  x: 0,
  y: 0,
  scaleX: 1,
  scaleY: 1,
  rotation: 0,
  locked: true
};

function _emptyFloor(id, name) {
  return {
    id,
    name: name || t('common.floor.name', { index: id }),
    elevation: id * FLOOR_DEFAULTS.FLOOR_HEIGHT,
    height: FLOOR_DEFAULTS.FLOOR_HEIGHT,
    rooms: [], doors: [], windows: [], entities: [], aesthetics: [],
    backgroundImage: { ...DEFAULT_BACKGROUND_IMAGE }
  };
}

const FLOOR_DATA_KEYS = ['rooms', 'doors', 'windows', 'entities', 'aesthetics'];

export class EditorStore extends EventTarget {
  constructor() {
    super();
    this._configRevision = 0;
    this._inTransaction = false;
    this.state = {
      config: {
        title: '',
        north_offset: 0,
        levels: 1,
        floors: [],          // populated in multi-floor mode
        rooms: [],
        doors: [],
        windows: [],
        entities: [],
        aesthetics: [],
        scale_factor: 1      // 1 editor unit = scale_factor cm (set via calibration)
      },
      ui: {
        activeTool: null,
        roomShape: 'polygon', // polygon | rect | circle | ellipse
        pendingPreset: null, // { kind: 'aesthetic'|'entity', type: string }
        sidebarTab: 'properties', // properties | yaml | preview
        selection: null,
        subSelection: null, // { kind: 'vertex'|'wall', roomId, index }
        multiSubSelection: [], // Array of { kind: 'vertex'|'wall', roomId, index }
        multiSelection: [], // Array of { type: 'room'|'door'|'window'|'entity', id?, index? }
        selectionLayer: 'structure', // structure|openings|entities|aesthetics
        layerVisibility: {
          structure: true,
          openings: true,
          entities: true,
          aesthetics: true
        },
        layerLocked: {
          structure: false,
          openings: false,
          entities: false,
          aesthetics: false
        },
        currentFloorIndex: 0,
        grid: { size: 10, snap: true, visible: true },
        angleSnap: 15, // 0=off, 15, 45, 90 degrees
        editPoints: false, // show vertex+wall handles on selected room
        isolatedRoomId: null, // room focus mode: only this room's contents are editable
        zoom: 1,
        pan: { x: 0, y: 0 },
        mousePos: { x: 0, y: 0 },
        undoCount: 0,
        redoCount: 0,
        backgroundImage: {
          url: null,       // blob URL or data URL of the image
          visible: true,
          opacity: 0.3,
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          rotation: 0,
          locked: true
        },
        importPending: null,  // { file, result, summary, warnings } when YAML import awaits Replace/Merge
        calibrationMode: false,
        calibrationPoints: [],  // [{ x, y }, { x, y }] content coords when calibrating scale
        traceMode: false        // click inside a room of the background image to trace its outline
      }
    };
  }
  
  getState() { return this.state; }
  
  get configRevision() { return this._configRevision; }
  
  setConfig(updates) {
    const validKeys = ['title', 'north_offset', 'rooms', 'doors', 'windows', 'entities', 'aesthetics', 'levels', 'floors', 'scale_factor', 'default_view'];
    
    // Filter out invalid keys
    const filtered = {};
    for (const key in updates) {
      if (validKeys.includes(key)) {
        filtered[key] = updates[key];
      } else {
        console.warn('[EditorStore] Ignoring unknown config key:', key);
      }
    }
    
    // Room geometry edits drag the openings on the edited walls along, unless the caller
    // already positions them (room move, YAML/import, history restore).
    if ('rooms' in filtered && !('doors' in filtered) && !('windows' in filtered) && !('floors' in filtered)) {
      const prevRooms = this.state.config.rooms;
      const doors = reattachOpenings(prevRooms, filtered.rooms, this.state.config.doors);
      const windows = reattachOpenings(prevRooms, filtered.rooms, this.state.config.windows);
      if (doors) filtered.doors = doors;
      if (windows) filtered.windows = windows;
    }

    this.state.config = { ...this.state.config, ...filtered };

    // When floors[] is replaced wholesale (e.g. YAML import), reset floor index
    // and ensure each floor has backgroundImage.
    if ('floors' in updates) {
      const floors = this.state.config.floors || [];
      floors.forEach(f => {
        if (!f.backgroundImage) f.backgroundImage = { ...DEFAULT_BACKGROUND_IMAGE };
      });
      if (this.state.ui.currentFloorIndex >= floors.length) {
        this.state.ui.currentFloorIndex = 0;
      }
      if (floors.length > 0) {
        const idx = this.state.ui.currentFloorIndex;
        const f = floors[idx];
        if (f?.backgroundImage) this.state.ui.backgroundImage = { ...DEFAULT_BACKGROUND_IMAGE, ...f.backgroundImage };
      }
    } else if (this.state.config.floors.length > 0) {
      // Keep floors[] in sync when working-set data changes
      const hasWorkingSetUpdate = FLOOR_DATA_KEYS.some(k => k in updates);
      if (hasWorkingSetUpdate) {
        this._syncWorkingSetToFloor();
      }
    }

    this._configRevision++;
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config', keys: Object.keys(filtered) } }));
  }

  /**
   * Merge imported config into the current working set (add rooms/entities/etc.
   * without replacing). Rooms are merged by id (only new ids added). Doors,
   * windows and entities are appended.
   * @param {Object} imported - Parsed config from YAML (may have rooms/doors/windows/entities or floors[].*)
   */
  mergeConfig(imported) {
    const cur = this.state.config;
    const impRooms = imported.rooms ?? imported.floors?.[0]?.rooms ?? [];
    const impDoors = imported.doors ?? imported.floors?.[0]?.doors ?? [];
    const impWindows = imported.windows ?? imported.floors?.[0]?.windows ?? [];
    const impEntities = imported.entities ?? imported.floors?.[0]?.entities ?? [];
    const impAesthetics = imported.aesthetics ?? imported.floors?.[0]?.aesthetics ?? [];

    const existingRoomIds = new Set((cur.rooms || []).map(r => r.id));
    const newRooms = (cur.rooms || []).slice();
    for (const r of impRooms) {
      if (!existingRoomIds.has(r.id)) {
        newRooms.push(r);
        existingRoomIds.add(r.id);
      }
    }

    const newDoors = [...(cur.doors || []), ...impDoors];
    const newWindows = [...(cur.windows || []), ...impWindows];
    const newEntities = [...(cur.entities || []), ...impEntities];
    const newAesthetics = [...(cur.aesthetics || []), ...impAesthetics];

    this.setConfig({
      rooms: newRooms,
      doors: newDoors,
      windows: newWindows,
      entities: newEntities,
      aesthetics: newAesthetics
    });
  }
  
  setUI(updates) {
    this.state.ui = { ...this.state.ui, ...updates };
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  setMousePos(pos) {
    this.state.ui.mousePos = pos;
    this.dispatchEvent(new CustomEvent('mousepos', { detail: pos }));
  }

  setBackgroundImage(updates) {
    this.state.ui.backgroundImage = { ...this.state.ui.backgroundImage, ...updates };
    // Persist to current floor when in multi-floor mode
    const { config } = this.state;
    if (config.floors?.length > 0) {
      const idx = this.state.ui.currentFloorIndex;
      const floor = config.floors[idx];
      if (floor) floor.backgroundImage = { ...this.state.ui.backgroundImage };
    }
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }
  
  setActiveTool(tool) {
    const preset = this.state.ui.pendingPreset;
    const keepPreset = preset && preset.kind === tool;
    this.setUI({ activeTool: tool, pendingPreset: keepPreset ? preset : null });
  }

  setActivePreset(kind, type) {
    this.setUI({ activeTool: kind, pendingPreset: { kind, type } });
  }

  // ── Multi-Floor ─────────────────────────────────────────────────────────

  get isMultiFloor() {
    return this.state.config.floors.length > 1;
  }

  get currentFloorIndex() {
    return this.state.ui.currentFloorIndex;
  }

  /**
   * Save the working set (rooms/doors/windows/entities) back into
   * floors[currentFloorIndex]. No-op when in single-floor (flat) mode.
   */
  _syncWorkingSetToFloor() {
    const { config } = this.state;
    if (config.floors.length === 0) return;
    const idx = this.state.ui.currentFloorIndex;
    const floor = config.floors[idx];
    if (!floor) return;
    for (const key of FLOOR_DATA_KEYS) {
      floor[key] = config[key];
    }
  }

  /**
   * Load floor data into the working set.
   */
  _loadFloorToWorkingSet(floorIndex) {
    const floor = this.state.config.floors[floorIndex];
    if (!floor) return;
    for (const key of FLOOR_DATA_KEYS) {
      this.state.config[key] = floor[key] ?? [];
    }
  }

  /**
   * Switch active floor. Saves current floor (including background image), loads new one, clears selection.
   */
  setCurrentFloor(index) {
    const { config } = this.state;
    if (index < 0 || index >= config.floors.length) return;
    if (index === this.state.ui.currentFloorIndex) return;

    this._syncWorkingSetToFloor();
    const currentIdx = this.state.ui.currentFloorIndex;
    const floor = config.floors[currentIdx];
    if (floor) floor.backgroundImage = { ...this.state.ui.backgroundImage };
    this._loadFloorToWorkingSet(index);
    this.state.ui.currentFloorIndex = index;
    const newFloor = config.floors[index];
    this.state.ui.backgroundImage = newFloor?.backgroundImage
      ? { ...DEFAULT_BACKGROUND_IMAGE, ...newFloor.backgroundImage }
      : { ...DEFAULT_BACKGROUND_IMAGE };
    this._configRevision++;
    this.setUI({ currentFloorIndex: index, selection: null, subSelection: null, multiSubSelection: [], multiSelection: [] });
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
  }

  /**
   * Ensure we're in multi-floor mode. On first call migrates flat data → floors[0].
   */
  _ensureMultiFloor() {
    const { config } = this.state;
    if (config.floors.length > 0) {
      this._syncWorkingSetToFloor();
      return;
    }
    const floor0 = _emptyFloor(0, t('common.floor.ground'));
    for (const key of FLOOR_DATA_KEYS) {
      floor0[key] = config[key] ?? [];
    }
    floor0.backgroundImage = { ...DEFAULT_BACKGROUND_IMAGE, ...this.state.ui.backgroundImage };
    config.floors = [floor0];
    config.levels = 1;
    this.state.ui.currentFloorIndex = 0;
  }

  /**
   * Add an empty floor and switch to it.
   */
  addFloor() {
    this.pushHistory();
    this._ensureMultiFloor();
    const { config } = this.state;
    const prevFloor = config.floors[this.state.ui.currentFloorIndex];
    if (prevFloor) prevFloor.backgroundImage = { ...this.state.ui.backgroundImage };
    const newId = config.floors.length;
    const newFloor = _emptyFloor(newId, t('common.floor.name', { index: newId }));
    config.floors.push(newFloor);
    config.levels = config.floors.length;
    this._loadFloorToWorkingSet(newId);
    this.state.ui.currentFloorIndex = newId;
    this.state.ui.backgroundImage = { ...DEFAULT_BACKGROUND_IMAGE };
    this._configRevision++;
    this.setUI({ currentFloorIndex: newId, selection: null, subSelection: null, multiSubSelection: [], multiSelection: [] });
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
  }

  /**
   * Remove a floor by index. Cannot remove the last floor.
   * If the active floor is removed, switch to the previous (or 0).
   */
  removeFloor(index) {
    const { config } = this.state;
    if (config.floors.length <= 1) return;
    if (index < 0 || index >= config.floors.length) return;

    this.pushHistory();
    this._syncWorkingSetToFloor();
    config.floors.splice(index, 1);
    config.levels = config.floors.length;

    config.floors.forEach((f, i) => { f.id = i; });

    let newIndex = this.state.ui.currentFloorIndex;
    if (newIndex >= config.floors.length) newIndex = config.floors.length - 1;
    if (newIndex < 0) newIndex = 0;
    this._loadFloorToWorkingSet(newIndex);
    this.state.ui.currentFloorIndex = newIndex;

    const activeFloor = config.floors[newIndex];
    this.state.ui.backgroundImage = activeFloor?.backgroundImage
      ? { ...DEFAULT_BACKGROUND_IMAGE, ...activeFloor.backgroundImage }
      : { ...DEFAULT_BACKGROUND_IMAGE };

    if (config.floors.length === 1) {
      this._loadFloorToWorkingSet(0);
      config.floors = [];
      config.levels = 1;
      this.state.ui.currentFloorIndex = 0;
    }

    this._configRevision++;
    this.setUI({ currentFloorIndex: this.state.ui.currentFloorIndex, selection: null, subSelection: null, multiSubSelection: [], multiSelection: [] });
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
  }

  /**
   * Duplicate a floor (deep copy) and switch to the copy.
   */
  duplicateFloor(index) {
    const { config } = this.state;
    this.pushHistory();
    this._ensureMultiFloor();
    if (index < 0 || index >= config.floors.length) return;

    this._syncWorkingSetToFloor();
    const source = config.floors[index];
    const newId = config.floors.length;
    const dup = {
      ..._emptyFloor(newId, t('common.floor.copy', { name: source.name })),
      rooms: structuredClone(source.rooms),
      doors: structuredClone(source.doors),
      windows: structuredClone(source.windows),
      entities: structuredClone(source.entities),
      aesthetics: structuredClone(source.aesthetics || []),
      backgroundImage: { ...DEFAULT_BACKGROUND_IMAGE, ...source.backgroundImage }
    };

    // Re-generate room IDs and keep entity & aesthetic room references in sync
    const suffix = `_f${newId}`;
    for (const room of dup.rooms) {
      room.id = room.id + suffix;
      room.name = room.name ? room.name + suffix : room.id;
    }
    for (const ent of dup.entities) {
      if (ent.room) ent.room = ent.room + suffix;
    }
    for (const item of dup.aesthetics) {
      if (item.room) item.room = item.room + suffix;
      if (item.id) item.id = item.id + suffix;
    }

    config.floors.push(dup);
    config.levels = config.floors.length;
    this._loadFloorToWorkingSet(newId);
    this.state.ui.currentFloorIndex = newId;
    this.state.ui.backgroundImage = { ...DEFAULT_BACKGROUND_IMAGE, ...dup.backgroundImage };
    this._configRevision++;
    this.setUI({ currentFloorIndex: newId, selection: null, subSelection: null, multiSubSelection: [], multiSelection: [] });
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
  }

  /**
   * Update properties of a specific floor (name, elevation, height).
   */
  setFloorProperties(index, updates) {
    const { config } = this.state;
    if (config.floors.length === 0 || index < 0 || index >= config.floors.length) return;
    const floor = config.floors[index];
    if (updates.name !== undefined) floor.name = updates.name;
    if (updates.elevation !== undefined) floor.elevation = updates.elevation;
    if (updates.height !== undefined) floor.height = updates.height;
    this._configRevision++;
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
  }

  /**
   * Get the full floors array (syncing current working set first).
   * Useful for serialization and preview.
   */
  getFloors() {
    const { config } = this.state;
    if (config.floors.length === 0) return [];
    this._syncWorkingSetToFloor();
    return config.floors;
  }

  // ── Multi Sub-Selection ────────────────────────────────────────────────

  addToMultiSubSelection(item) {
    if (this.isInMultiSubSelection(item)) return;
    this.state.ui.multiSubSelection = [...this.state.ui.multiSubSelection, item];
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  removeFromMultiSubSelection(item) {
    this.state.ui.multiSubSelection = this.state.ui.multiSubSelection.filter(
      s => !(s.kind === item.kind && s.roomId === item.roomId && s.index === item.index)
    );
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  toggleMultiSubSelection(item) {
    if (this.isInMultiSubSelection(item)) {
      this.removeFromMultiSubSelection(item);
    } else {
      this.addToMultiSubSelection(item);
    }
  }

  clearMultiSubSelection() {
    if (this.state.ui.multiSubSelection.length === 0) return;
    this.state.ui.multiSubSelection = [];
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  // ── Multi-selection for elements (rooms/doors/windows/entities) ─────────

  setMultiSelection(items) {
    this.state.ui.multiSelection = items || [];
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  addToMultiSelection(item) {
    if (this.isInMultiSelection(item)) return;
    this.state.ui.multiSelection = [...this.state.ui.multiSelection, item];
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  removeFromMultiSelection(item) {
    this.state.ui.multiSelection = this.state.ui.multiSelection.filter(
      s => !(s.type === item.type && s.id === item.id && s.index === item.index)
    );
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  toggleMultiSelection(item) {
    if (this.isInMultiSelection(item)) {
      this.removeFromMultiSelection(item);
    } else {
      this.addToMultiSelection(item);
    }
  }

  clearMultiSelection() {
    if (this.state.ui.multiSelection.length === 0) return;
    this.state.ui.multiSelection = [];
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  isInMultiSelection(item) {
    return this.state.ui.multiSelection.some(
      s => s.type === item.type && s.id === item.id && s.index === item.index
    );
  }

  deleteMultiSelection() {
    const items = this.state.ui.multiSelection.filter((s) => !this.isItemLocked(s));
    if (!items.length) return;
    const config = this.state.config;
    const locked = this.state.ui.layerLocked || {};
    const roomIds = new Set(items.filter(i => i.type === 'room').map(i => i.id));
    const doorIdx = new Set(items.filter(i => i.type === 'door').map(i => i.index));
    const windowIdx = new Set(items.filter(i => i.type === 'window').map(i => i.index));
    const entityIdx = new Set(items.filter(i => i.type === 'entity').map(i => i.index));
    const aestheticIds = new Set(items.filter(i => i.type === 'aesthetic').map(i => i.id));

    if (locked.structure) roomIds.clear();
    if (locked.openings) { doorIdx.clear(); windowIdx.clear(); }
    if (locked.entities) entityIdx.clear();
    if (locked.aesthetics) aestheticIds.clear();

    const rooms = config.rooms.filter(r => !roomIds.has(r.id));
    const doors = config.doors.filter((_, i) => !doorIdx.has(i));
    const windows = config.windows.filter((_, i) => !windowIdx.has(i));
    const entities = config.entities.filter((_, i) => !entityIdx.has(i));
    const aesthetics = (config.aesthetics || []).filter(a => !aestheticIds.has(a.id));

    this.setConfig({ rooms, doors, windows, entities, aesthetics });
    this.setUI({ selection: null, subSelection: null, multiSelection: [] });
  }

  duplicateSelection() {
    const { selection } = this.state.ui;
    if (!selection) return;
    this.duplicateMultiSelection([selection]);
  }

  duplicateMultiSelection(items = null) {
    const selections = items || this.state.ui.multiSelection;
    if (!selections.length) return;

    const config = this.state.config;
    const locked = this.state.ui.layerLocked || {};
    const dx = 20;
    const dy = 20;

    const rooms = [...config.rooms];
    const doors = [...config.doors];
    const windows = [...config.windows];
    const entities = [...config.entities];
    const aesthetics = [...(config.aesthetics || [])];

    const roomIds = new Set(rooms.map(r => r.id));
    const entityIds = new Set(entities.map(e => e.entity_id));
    const aestheticIds = new Set(aesthetics.map(a => a.id));

    const newSelections = [];

    for (const sel of selections) {
      if (sel.type === 'room') {
        if (locked.structure) continue;
        const room = rooms.find(r => r.id === sel.id);
        if (!room) continue;
        const baseId = `${room.id}_copy`;
        const newId = this._uniqueId(baseId, roomIds);
        roomIds.add(newId);
        const newRoom = {
          ...room,
          id: newId,
          name: room.name ? `${room.name} (${t('common.copy')})` : newId,
          points: room.points.map(p => [p[0] + dx, p[1] + dy]),
          open_walls: [...(room.open_walls || [])]
        };
        rooms.push(newRoom);
        newSelections.push({ type: 'room', id: newId });
      } else if (sel.type === 'door') {
        if (locked.openings) continue;
        const door = doors[sel.index];
        if (!door) continue;
        doors.push({ ...door, x: door.x + dx, z: door.z + dy });
        newSelections.push({ type: 'door', index: doors.length - 1 });
      } else if (sel.type === 'window') {
        if (locked.openings) continue;
        const win = windows[sel.index];
        if (!win) continue;
        windows.push({ ...win, x: win.x + dx, z: win.z + dy });
        newSelections.push({ type: 'window', index: windows.length - 1 });
      } else if (sel.type === 'entity') {
        if (locked.entities) continue;
        const entity = entities[sel.index];
        if (!entity) continue;
        const baseId = `${entity.entity_id}_copy`;
        const newId = this._uniqueId(baseId, entityIds);
        entityIds.add(newId);
        entities.push({ ...entity, entity_id: newId, x: entity.x + dx, z: entity.z + dy });
        newSelections.push({ type: 'entity', index: entities.length - 1, id: newId });
      } else if (sel.type === 'aesthetic') {
        if (locked.aesthetics) continue;
        const item = aesthetics.find(a => a.id === sel.id);
        if (!item) continue;
        const baseId = `${item.id}_copy`;
        const newId = this._uniqueId(baseId, aestheticIds);
        aestheticIds.add(newId);
        aesthetics.push({ ...item, id: newId, x: item.x + dx, z: item.z + dy });
        newSelections.push({ type: 'aesthetic', id: newId });
      }
    }

    if (newSelections.length === 0) return;
    this.pushHistory();
    this.setConfig({ rooms, doors, windows, entities, aesthetics });
    this.setUI({ selection: newSelections[0] || null, multiSelection: newSelections });
  }

  /** Config object behind a selection ({type, id|index}). */
  selectionItem(sel) {
    const c = this.state.config;
    if (!sel) return null;
    if (sel.type === 'room') return c.rooms.find((r) => r.id === sel.id) || null;
    if (sel.type === 'door') return c.doors[sel.index] || null;
    if (sel.type === 'window') return c.windows[sel.index] || null;
    if (sel.type === 'entity') return c.entities[sel.index ?? c.entities.findIndex((e) => e.entity_id === sel.id)] || null;
    if (sel.type === 'aesthetic') return (c.aesthetics || []).find((a) => a.id === sel.id) || null;
    return null;
  }

  /** Per-element `locked: true` blocks canvas moves, rotation, resize and delete (the panel can still unlock). */
  isItemLocked(sel) {
    return this.selectionItem(sel)?.locked === true;
  }

  /** Selections for every element tagged with `group`. */
  groupMembers(group) {
    if (!group) return [];
    const c = this.state.config;
    const out = [];
    c.rooms.forEach((r) => r.group === group && out.push({ type: 'room', id: r.id }));
    c.doors.forEach((d, i) => d.group === group && out.push({ type: 'door', index: i }));
    c.windows.forEach((w, i) => w.group === group && out.push({ type: 'window', index: i }));
    c.entities.forEach((e, i) => e.group === group && out.push({ type: 'entity', index: i, id: e.entity_id }));
    (c.aesthetics || []).forEach((a) => a.group === group && out.push({ type: 'aesthetic', id: a.id }));
    return out;
  }

  _selectedItems() {
    const { selection, multiSelection } = this.state.ui;
    return multiSelection?.length > 0 ? multiSelection : (selection ? [selection] : []);
  }

  /** Write `patch` (undefined values delete the key) onto every selected element. */
  _patchSelected(patch) {
    const items = this._selectedItems();
    if (!items.length) return false;
    const c = this.state.config;
    const rooms = [...c.rooms];
    const doors = [...c.doors];
    const windows = [...c.windows];
    const entities = [...c.entities];
    const aesthetics = [...(c.aesthetics || [])];
    const apply = (obj) => {
      const next = { ...obj, ...patch };
      for (const k of Object.keys(patch)) if (patch[k] === undefined) delete next[k];
      return next;
    };
    for (const sel of items) {
      if (sel.type === 'room') {
        const i = rooms.findIndex((r) => r.id === sel.id);
        if (i >= 0) rooms[i] = apply(rooms[i]);
      } else if (sel.type === 'door' && doors[sel.index]) doors[sel.index] = apply(doors[sel.index]);
      else if (sel.type === 'window' && windows[sel.index]) windows[sel.index] = apply(windows[sel.index]);
      else if (sel.type === 'entity') {
        const i = sel.index ?? entities.findIndex((e) => e.entity_id === sel.id);
        if (entities[i]) entities[i] = apply(entities[i]);
      } else if (sel.type === 'aesthetic') {
        const i = aesthetics.findIndex((a) => a.id === sel.id);
        if (i >= 0) aesthetics[i] = apply(aesthetics[i]);
      }
    }
    this.pushHistory();
    this.setConfig({ rooms, doors, windows, entities, aesthetics });
    return true;
  }

  /** Lock the selection, or unlock it when every selected element is already locked. */
  toggleLockSelection() {
    const items = this._selectedItems();
    if (!items.length) return;
    const allLocked = items.every((s) => this.isItemLocked(s));
    this._patchSelected({ locked: allLocked ? undefined : true });
  }

  /** Tag 2+ selected elements with a fresh group id, or ungroup when they already share one. */
  toggleGroupSelection() {
    const items = this._selectedItems();
    if (!items.length) return;
    const groups = new Set(items.map((s) => this.selectionItem(s)?.group));
    if (groups.size === 1 && [...groups][0]) {
      this._patchSelected({ group: undefined });
      return;
    }
    if (items.length < 2) return;
    const used = new Set();
    const c = this.state.config;
    [...c.rooms, ...c.doors, ...c.windows, ...c.entities, ...(c.aesthetics || [])].forEach((o) => o.group && used.add(o.group));
    this._patchSelected({ group: this._uniqueId('group_1', used) });
  }

  /**
   * Copy the current selection to the in-memory clipboard. Room-relative items are stored
   * in absolute cm so they can be pasted into any room.
   * @returns {number} items copied
   */
  copySelection() {
    const { selection, multiSelection } = this.state.ui;
    const items = multiSelection?.length > 0 ? multiSelection : (selection ? [selection] : []);
    const config = this.state.config;
    const bounds = buildRoomBoundsMap(config.rooms);
    const abs = (item) => {
      const b = item.room ? bounds.get(item.room) : null;
      return { ...structuredClone(item), x: (b?.minX ?? 0) + (item.x ?? 0), z: (b?.minZ ?? 0) + (item.z ?? 0) };
    };
    const clip = [];
    for (const sel of items) {
      if (sel.type === 'room') {
        const room = config.rooms.find((r) => r.id === sel.id);
        if (room) clip.push({ type: 'room', data: structuredClone(room) });
      } else if (sel.type === 'door' || sel.type === 'window') {
        const item = config[`${sel.type}s`][sel.index];
        if (item) clip.push({ type: sel.type, data: structuredClone(item) });
      } else if (sel.type === 'entity') {
        const e = config.entities[sel.index ?? config.entities.findIndex((it) => it.entity_id === sel.id)];
        if (e) clip.push({ type: 'entity', data: abs(e) });
      } else if (sel.type === 'aesthetic') {
        const a = (config.aesthetics || []).find((it) => it.id === sel.id);
        if (a) clip.push({ type: 'aesthetic', data: abs(a) });
      }
    }
    if (clip.length) {
      this._clipboard = clip;
      this._pasteCount = 0;
    }
    return clip.length;
  }

  /**
   * Paste the clipboard. With `at` (content cm) the copy is centred there, otherwise it is
   * offset 20 cm per paste. Entities/furniture join the room they land in.
   * @param {{x:number,y:number}|null} at
   */
  pasteClipboard(at = null) {
    const clip = this._clipboard;
    if (!clip?.length) return;
    const locked = this.state.ui.layerLocked || {};
    const config = this.state.config;
    const pts = clip.flatMap(({ type, data }) => (type === 'room' ? data.points.map(([x, z]) => ({ x, z })) : [{ x: data.x, z: data.z }]));
    const cx = (Math.min(...pts.map((p) => p.x)) + Math.max(...pts.map((p) => p.x))) / 2;
    const cz = (Math.min(...pts.map((p) => p.z)) + Math.max(...pts.map((p) => p.z))) / 2;
    this._pasteCount = (this._pasteCount || 0) + 1;
    const dx = Math.round(at ? at.x - cx : 20 * this._pasteCount);
    const dz = Math.round(at ? at.y - cz : 20 * this._pasteCount);

    const rooms = [...config.rooms];
    const doors = [...config.doors];
    const windows = [...config.windows];
    const entities = [...config.entities];
    const aesthetics = [...(config.aesthetics || [])];
    const roomIds = new Set(rooms.map((r) => r.id));
    const entityIds = new Set(entities.map((e) => e.entity_id));
    const aestheticIds = new Set(aesthetics.map((a) => a.id));
    const sel = [];

    // Rooms first so pasted contents can land inside pasted rooms
    for (const { type, data } of clip) {
      if (type !== 'room' || locked.structure) continue;
      const id = this._uniqueId(`${data.id}_copy`, roomIds);
      roomIds.add(id);
      rooms.push({ ...structuredClone(data), id, points: data.points.map(([x, z]) => [x + dx, z + dz]) });
      sel.push({ type: 'room', id });
    }
    const bounds = buildRoomBoundsMap(rooms);
    const place = (data, centre) => {
      const x = data.x + dx;
      const z = data.z + dz;
      const room = findContainingRoom(rooms, { x: x + centre.x, y: z + centre.z })
        || rooms.find((r) => r.id === data.room);
      const b = room ? bounds.get(room.id) : null;
      return { ...structuredClone(data), room: room?.id, x: Math.round(x - (b?.minX ?? 0)), z: Math.round(z - (b?.minZ ?? 0)) };
    };
    for (const { type, data } of clip) {
      if ((type === 'door' || type === 'window') && !locked.openings) {
        const list = type === 'door' ? doors : windows;
        list.push({ ...structuredClone(data), x: data.x + dx, z: data.z + dz });
        sel.push({ type, index: list.length - 1 });
      } else if (type === 'entity' && !locked.entities) {
        const id = this._uniqueId(`${data.entity_id}_copy`, entityIds);
        entityIds.add(id);
        entities.push({ ...place(data, { x: 0, z: 0 }), entity_id: id });
        sel.push({ type: 'entity', index: entities.length - 1, id });
      } else if (type === 'aesthetic' && !locked.aesthetics) {
        const id = this._uniqueId(`${data.id}_copy`, aestheticIds);
        aestheticIds.add(id);
        aesthetics.push({ ...place(data, { x: (data.w || 100) / 2, z: (data.d || 100) / 2 }), id });
        sel.push({ type: 'aesthetic', id });
      }
    }
    if (!sel.length) return;
    this.pushHistory();
    this.setConfig({ rooms, doors, windows, entities, aesthetics });
    this.setUI({ selection: sel[0], multiSelection: sel.length > 1 ? sel : [] });
  }

  _uniqueId(base, usedSet) {
    let id = base;
    let n = 1;
    while (usedSet.has(id)) {
      id = `${base}_${n++}`;
    }
    return id;
  }

  /**
   * Nudge selected element(s) by (dx, dy) in cm.
   */
  nudgeSelection(dx, dy) {
    if (!dx && !dy) return;
    const { layerLocked = {} } = this.state.ui;
    const items = this._selectedItems().filter((s) => !this.isItemLocked(s));
    if (!items.length) return;

    const config = this.state.config;
    const rooms = config.rooms.map((r) => ({ ...r, points: r.points.map((p) => [...p]) }));
    const doors = config.doors.map((d) => ({ ...d }));
    const windows = config.windows.map((w) => ({ ...w }));
    const entities = config.entities.map((e) => ({ ...e }));
    const aesthetics = (config.aesthetics || []).map((a) => ({ ...a }));

    let changed = false;
    for (const sel of items) {
      if (sel.type === 'room' && !layerLocked.structure) {
        const room = rooms.find((r) => r.id === sel.id);
        if (room) {
          room.points = room.points.map((p) => [Math.round(p[0] + dx), Math.round(p[1] + dy)]);
          changed = true;
        }
      } else if (sel.type === 'door' && !layerLocked.openings && doors[sel.index]) {
        doors[sel.index].x = Math.round((doors[sel.index].x ?? 0) + dx);
        doors[sel.index].z = Math.round((doors[sel.index].z ?? 0) + dy);
        changed = true;
      } else if (sel.type === 'window' && !layerLocked.openings && windows[sel.index]) {
        windows[sel.index].x = Math.round((windows[sel.index].x ?? 0) + dx);
        windows[sel.index].z = Math.round((windows[sel.index].z ?? 0) + dy);
        changed = true;
      } else if (sel.type === 'entity' && !layerLocked.entities) {
        const idx = sel.index ?? entities.findIndex((e) => e.entity_id === sel.id);
        if (idx >= 0 && entities[idx]) {
          entities[idx].x = Math.round((entities[idx].x ?? 0) + dx);
          entities[idx].z = Math.round((entities[idx].z ?? 0) + dy);
          changed = true;
        }
      } else if (sel.type === 'aesthetic' && !layerLocked.aesthetics) {
        const item = aesthetics.find((a) => a.id === sel.id);
        if (item) {
          item.x = Math.round((item.x ?? 0) + dx);
          item.z = Math.round((item.z ?? 0) + dy);
          changed = true;
        }
      }
    }

    if (!changed) return;
    this.pushHistory();
    this.setConfig({ rooms, doors, windows, entities, aesthetics });
  }

  /**
   * Rotate selected element(s) by deltaDeg (wrapping 0..359°).
   */
  rotateSelection(deltaDeg) {
    if (!deltaDeg) return;
    const { layerLocked = {} } = this.state.ui;
    const items = this._selectedItems().filter((s) => !this.isItemLocked(s));
    if (!items.length) return;

    const config = this.state.config;
    const doors = config.doors.map((d) => ({ ...d }));
    const windows = config.windows.map((w) => ({ ...w }));
    const entities = config.entities.map((e) => ({ ...e }));
    const aesthetics = (config.aesthetics || []).map((a) => ({ ...a }));

    const wrap = (deg) => ((Math.round(deg) % 360) + 360) % 360;
    let changed = false;

    for (const sel of items) {
      if (sel.type === 'door' && !layerLocked.openings && doors[sel.index]) {
        doors[sel.index].rot = wrap((doors[sel.index].rot ?? 0) + deltaDeg);
        changed = true;
      } else if (sel.type === 'window' && !layerLocked.openings && windows[sel.index]) {
        windows[sel.index].rot = wrap((windows[sel.index].rot ?? 0) + deltaDeg);
        changed = true;
      } else if (sel.type === 'entity' && !layerLocked.entities) {
        const idx = sel.index ?? entities.findIndex((e) => e.entity_id === sel.id);
        if (idx >= 0 && entities[idx]) {
          entities[idx].rot = wrap((entities[idx].rot ?? 0) + deltaDeg);
          changed = true;
        }
      } else if (sel.type === 'aesthetic' && !layerLocked.aesthetics) {
        const item = aesthetics.find((a) => a.id === sel.id);
        if (item) {
          item.rot = wrap((item.rot ?? 0) + deltaDeg);
          changed = true;
        }
      }
    }

    if (!changed) return;
    this.pushHistory();
    this.setConfig({ doors, windows, entities, aesthetics });
  }

  /**
   * Align 2+ multi-selected items along an edge or center axis.
   * @param {'left'|'centerX'|'right'|'top'|'centerY'|'bottom'|'distributeX'|'distributeY'} mode
   */
  alignMultiSelection(mode) {
    const { layerLocked = {} } = this.state.ui;
    const multiSelection = (this.state.ui.multiSelection || []).filter((s) => !this.isItemLocked(s));
    if (multiSelection.length < 2) return;

    const config = this.state.config;
    const rooms = config.rooms.map((r) => ({ ...r, points: r.points.map((p) => [...p]) }));
    const doors = config.doors.map((d) => ({ ...d }));
    const windows = config.windows.map((w) => ({ ...w }));
    const entities = config.entities.map((e) => ({ ...e }));
    const aesthetics = (config.aesthetics || []).map((a) => ({ ...a }));

    const roomOrigin = (roomId) => {
      const r = rooms.find((rm) => rm.id === roomId);
      if (!r?.points?.length) return { ox: 0, oz: 0 };
      return {
        ox: Math.min(...r.points.map((p) => p[0])),
        oz: Math.min(...r.points.map((p) => p[1])),
      };
    };

    // Gather bounding boxes in absolute cm coordinates
    const entries = [];
    for (const sel of multiSelection) {
      if (sel.type === 'room' && !layerLocked.structure) {
        const room = rooms.find((r) => r.id === sel.id);
        if (!room?.points?.length) continue;
        const xs = room.points.map((p) => p[0]);
        const ys = room.points.map((p) => p[1]);
        entries.push({
          sel,
          minX: Math.min(...xs), maxX: Math.max(...xs),
          minY: Math.min(...ys), maxY: Math.max(...ys),
          move: (dx, dy) => {
            room.points = room.points.map((p) => [Math.round(p[0] + dx), Math.round(p[1] + dy)]);
          },
        });
      } else if (sel.type === 'door' && !layerLocked.openings && doors[sel.index]) {
        const d = doors[sel.index];
        const hw = (d.w || 90) / 2;
        entries.push({
          sel, minX: d.x - hw, maxX: d.x + hw, minY: d.z - 10, maxY: d.z + 10,
          move: (dx, dy) => { d.x = Math.round(d.x + dx); d.z = Math.round(d.z + dy); },
        });
      } else if (sel.type === 'window' && !layerLocked.openings && windows[sel.index]) {
        const w = windows[sel.index];
        const hw = (w.w || 120) / 2;
        entries.push({
          sel, minX: w.x - hw, maxX: w.x + hw, minY: w.z - 10, maxY: w.z + 10,
          move: (dx, dy) => { w.x = Math.round(w.x + dx); w.z = Math.round(w.z + dy); },
        });
      } else if (sel.type === 'entity' && !layerLocked.entities) {
        const idx = sel.index ?? entities.findIndex((e) => e.entity_id === sel.id);
        const e = entities[idx];
        if (!e) continue;
        const { ox, oz } = e.room ? roomOrigin(e.room) : { ox: 0, oz: 0 };
        const ax = ox + (e.x ?? 0);
        const az = oz + (e.z ?? 0);
        entries.push({
          sel, minX: ax - 15, maxX: ax + 15, minY: az - 15, maxY: az + 15,
          move: (dx, dy) => { e.x = Math.round((e.x ?? 0) + dx); e.z = Math.round((e.z ?? 0) + dy); },
        });
      } else if (sel.type === 'aesthetic' && !layerLocked.aesthetics) {
        const a = aesthetics.find((it) => it.id === sel.id);
        if (!a) continue;
        const { ox, oz } = a.room ? roomOrigin(a.room) : { ox: 0, oz: 0 };
        const ax = ox + (a.x ?? 0);
        const az = oz + (a.z ?? 0);
        const hw = (a.w || 100) / 2;
        const hd = (a.d || 100) / 2;
        entries.push({
          sel, minX: ax - hw, maxX: ax + hw, minY: az - hd, maxY: az + hd,
          move: (dx, dy) => { a.x = Math.round((a.x ?? 0) + dx); a.z = Math.round((a.z ?? 0) + dy); },
        });
      }
    }

    if (entries.length < 2) return;

    if (mode === 'distributeX' || mode === 'distributeY') {
      // Equal gaps between consecutive items; the two outermost stay put
      if (entries.length < 3) return;
      const [lo, hi] = mode === 'distributeX' ? ['minX', 'maxX'] : ['minY', 'maxY'];
      const sorted = [...entries].sort((a, b) => (a[lo] + a[hi]) - (b[lo] + b[hi]));
      const span = sorted.at(-1)[hi] - sorted[0][lo];
      const gap = (span - sorted.reduce((sum, e) => sum + e[hi] - e[lo], 0)) / (sorted.length - 1);
      let cursor = sorted[0][hi] + gap;
      for (const entry of sorted.slice(1, -1)) {
        const d = cursor - entry[lo];
        if (Math.abs(d) > 0.01) entry.move(mode === 'distributeX' ? d : 0, mode === 'distributeY' ? d : 0);
        cursor += entry[hi] - entry[lo] + gap;
      }
      this.pushHistory();
      this.setConfig({ rooms, doors, windows, entities, aesthetics });
      return;
    }

    const gMinX = Math.min(...entries.map((e) => e.minX));
    const gMaxX = Math.max(...entries.map((e) => e.maxX));
    const gMinY = Math.min(...entries.map((e) => e.minY));
    const gMaxY = Math.max(...entries.map((e) => e.maxY));
    const gCenterX = (gMinX + gMaxX) / 2;
    const gCenterY = (gMinY + gMaxY) / 2;

    for (const entry of entries) {
      let dx = 0;
      let dy = 0;
      if (mode === 'left') dx = gMinX - entry.minX;
      else if (mode === 'right') dx = gMaxX - entry.maxX;
      else if (mode === 'centerX') dx = gCenterX - (entry.minX + entry.maxX) / 2;
      else if (mode === 'top') dy = gMinY - entry.minY;
      else if (mode === 'bottom') dy = gMaxY - entry.maxY;
      else if (mode === 'centerY') dy = gCenterY - (entry.minY + entry.maxY) / 2;
      if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) entry.move(dx, dy);
    }

    this.pushHistory();
    this.setConfig({ rooms, doors, windows, entities, aesthetics });
  }

  isInMultiSubSelection(item) {
    return this.state.ui.multiSubSelection.some(
      s => s.kind === item.kind && s.roomId === item.roomId && s.index === item.index
    );
  }

  setMultiSubSelection(items) {
    this.state.ui.multiSubSelection = items;
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }

  deleteMultiSubSelection() {
    const items = this.state.ui.multiSubSelection;
    if (!items.length) return;

    this.pushHistory();
    const config = { ...this.state.config };
    const roomUpdates = new Map();

    // Group items by room
    for (const item of items) {
      if (!roomUpdates.has(item.roomId)) roomUpdates.set(item.roomId, { delVertices: new Set(), openWalls: new Set() });
      const entry = roomUpdates.get(item.roomId);
      if (item.kind === 'vertex') entry.delVertices.add(item.index);
      if (item.kind === 'wall') entry.openWalls.add(item.index);
    }

    const newRooms = config.rooms.map(r => {
      const entry = roomUpdates.get(r.id);
      if (!entry) return r;
      let room = { ...r };

      // Mark walls as open
      if (entry.openWalls.size > 0) {
        const existing = new Set(room.open_walls || []);
        for (const wi of entry.openWalls) existing.add(wi);
        room.open_walls = [...existing].sort((a, b) => a - b);
      }

      // Delete vertices (keep minimum 3)
      if (entry.delVertices.size > 0 && room.points.length - entry.delVertices.size >= 3) {
        room.points = room.points.filter((_, i) => !entry.delVertices.has(i));
        // Recalculate open_walls indices after vertex removal
        if (room.open_walls?.length) {
          const indexMap = [];
          let newIdx = 0;
          for (let i = 0; i < r.points.length; i++) {
            if (!entry.delVertices.has(i)) { indexMap[i] = newIdx++; }
          }
          room.open_walls = room.open_walls
            .filter(wi => indexMap[wi] !== undefined)
            .map(wi => indexMap[wi]);
        }
      }

      return room;
    });

    this.setConfig({ rooms: newRooms });
    this.setUI({ multiSubSelection: [], subSelection: null });
  }

  deleteSelection() {
    const { selection } = this.state.ui;
    if (!selection || this.isItemLocked(selection)) return;
    const config = this.state.config;
    const locked = this.state.ui.layerLocked || {};

    switch (selection.type) {
      case 'room':
        if (locked.structure) return;
        this.setConfig({ rooms: config.rooms.filter(r => r.id !== selection.id) });
        break;
      case 'door':
        if (locked.openings) return;
        this.setConfig({ doors: config.doors.filter((_, i) => i !== selection.index) });
        break;
      case 'window':
        if (locked.openings) return;
        this.setConfig({ windows: config.windows.filter((_, i) => i !== selection.index) });
        break;
      case 'entity': {
        if (locked.entities) return;
        const idx = selection.index ?? config.entities.findIndex(e => e.entity_id === selection.id);
        if (idx >= 0) {
          this.setConfig({ entities: config.entities.filter((_, i) => i !== idx) });
        }
        break;
      }
      case 'aesthetic': {
        if (locked.aesthetics) return;
        this.setConfig({ aesthetics: (config.aesthetics || []).filter(a => a.id !== selection.id) });
        break;
      }
    }

    this.setUI({ selection: null, subSelection: null });
  }
  
  /** Start a continuous edit transaction (e.g. dragging): records one snapshot and suppresses intermediate auto-pushes. */
  beginTransaction() {
    if (!this._inTransaction) {
      this.pushHistory();
      this._inTransaction = true;
    }
  }

  /** End a continuous edit transaction. */
  endTransaction() {
    this._inTransaction = false;
    this._historyCheckpointed = false;
  }

  /** Abort the current transaction: restore its checkpoint without leaving a redo entry. */
  cancelTransaction() {
    if (!this._inTransaction) return;
    this.endTransaction();
    this.undo();
    history.redoStack.pop();
    this.updateHistoryUI();
  }

  get inTransaction() {
    return this._inTransaction;
  }

  /**
   * Push current config to history (call after meaningful actions)
   */
  pushHistory() {
    history.pushState(this.state.config);
    this.updateHistoryUI();
    this._historyCheckpointed = true;
  }

  /** Read-and-clear the checkpoint flag set by pushHistory(). */
  consumeHistoryCheckpoint() {
    if (this._inTransaction) return true;
    const was = this._historyCheckpointed;
    this._historyCheckpointed = false;
    return !!was;
  }

  _syncUIAfterHistoryRestore() {
    const floors = this.state.config.floors || [];
    let floorIdx = this.state.ui.currentFloorIndex ?? 0;
    if (floors.length > 0) {
      floorIdx = Math.max(0, Math.min(floorIdx, floors.length - 1));
      const f = floors[floorIdx];
      if (f?.backgroundImage) {
        this.state.ui.backgroundImage = { ...DEFAULT_BACKGROUND_IMAGE, ...f.backgroundImage };
      }
    } else {
      floorIdx = 0;
    }
    this.state.ui.currentFloorIndex = floorIdx;
    this.state.ui.selection = null;
    this.state.ui.subSelection = null;
    this.state.ui.multiSelection = [];
    this.state.ui.multiSubSelection = [];
  }

  /**
   * Undo last action
   */
  undo() {
    const previousConfig = history.undo(this.state.config);
    if (previousConfig) {
      this.state.config = previousConfig;
      this._syncUIAfterHistoryRestore();
      this.updateHistoryUI();
      this._configRevision++;
      this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config', fromHistory: true } }));
    }
  }

  /**
   * Redo last undone action
   */
  redo() {
    const nextConfig = history.redo(this.state.config);
    if (nextConfig) {
      this.state.config = nextConfig;
      this._syncUIAfterHistoryRestore();
      this.updateHistoryUI();
      this._configRevision++;
      this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config', fromHistory: true } }));
    }
  }
  
  /**
   * Update UI counts for undo/redo buttons
   */
  updateHistoryUI() {
    this.setUI({
      undoCount: history.getUndoCount(),
      redoCount: history.getRedoCount()
    });
  }
}

export const store = new EditorStore();
