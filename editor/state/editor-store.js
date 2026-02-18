// Simple reactive store using EventTarget
import { history } from './history.js';

export class EditorStore extends EventTarget {
  constructor() {
    super();
    this.state = {
      config: {
        title: '',
        north_offset: 0,
        rooms: [],
        doors: [],
        windows: [],
        entities: []
      },
      ui: {
        activeTool: 'select',
        selection: null,
        subSelection: null, // { kind: 'vertex'|'wall', roomId, index }
        multiSubSelection: [], // Array of { kind: 'vertex'|'wall', roomId, index }
        grid: { size: 10, snap: true, visible: true },
        angleSnap: 15, // 0=off, 15, 45, 90 degrees
        editPoints: false, // show vertex+wall handles on selected room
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
        }
      }
    };
  }
  
  getState() { return this.state; }
  
  setConfig(updates) {
    // Validate config keys
    const validKeys = ['title', 'north_offset', 'rooms', 'doors', 'windows', 'entities', 'levels', 'floors'];
    for (const key in updates) {
      if (!validKeys.includes(key)) {
        console.warn('[EditorStore] Unknown config key:', key);
      }
    }
    
    this.state.config = { ...this.state.config, ...updates };
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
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
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }
  
  setActiveTool(tool) {
    this.setUI({ activeTool: tool });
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
    const { selection, subSelection } = this.state.ui;
    if (!selection) return;
    const config = this.state.config;
    
    switch (selection.type) {
      case 'room':
        this.setConfig({ rooms: config.rooms.filter(r => r.id !== selection.id) });
        break;
      case 'door':
        this.setConfig({ doors: config.doors.filter((_, i) => i !== selection.index) });
        break;
      case 'window':
        this.setConfig({ windows: config.windows.filter((_, i) => i !== selection.index) });
        break;
      case 'entity': {
        const idx = selection.index ?? config.entities.findIndex(e => e.entity_id === selection.id);
        if (idx >= 0) {
          this.setConfig({ entities: config.entities.filter((_, i) => i !== idx) });
        }
        break;
      }
    }
    
    this.setUI({ selection: null, subSelection: null });
  }
  
  /**
   * Push current config to history (call after meaningful actions)
   */
  pushHistory() {
    history.pushState(this.state.config);
    this.updateHistoryUI();
  }
  
  /**
   * Undo last action
   */
  undo() {
    const previousConfig = history.undo(this.state.config);
    if (previousConfig) {
      this.state.config = previousConfig;
      this.updateHistoryUI();
      this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
    }
  }
  
  /**
   * Redo last undone action
   */
  redo() {
    const nextConfig = history.redo(this.state.config);
    if (nextConfig) {
      this.state.config = nextConfig;
      this.updateHistoryUI();
      this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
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
