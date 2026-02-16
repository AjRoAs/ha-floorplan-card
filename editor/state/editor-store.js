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
        grid: { size: 10, snap: true, visible: true },
        angleSnap: 15, // 0=off, 15, 45, 90 degrees
        editPoints: false, // show vertex+wall handles on selected room
        zoom: 1,
        pan: { x: 0, y: 0 },
        mousePos: { x: 0, y: 0 },
        undoCount: 0,
        redoCount: 0
      }
    };
  }
  
  getState() { return this.state; }
  
  setConfig(updates) {
    this.state.config = { ...this.state.config, ...updates };
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'config' } }));
  }
  
  setUI(updates) {
    this.state.ui = { ...this.state.ui, ...updates };
    this.dispatchEvent(new CustomEvent('change', { detail: { type: 'ui' } }));
  }
  
  setActiveTool(tool) {
    this.setUI({ activeTool: tool });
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
