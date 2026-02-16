import { store } from '../state/editor-store.js';
import { history } from '../state/history.js';

export class ShortcutManager {
  constructor() {
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }
  
  init() {
    document.addEventListener('keydown', this.handleKeyDown);
  }
  
  destroy() {
    document.removeEventListener('keydown', this.handleKeyDown);
  }
  
  handleKeyDown(e) {
    // Don't trigger shortcuts when typing in inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
      return;
    }
    
    const key = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    const shift = e.shiftKey;
    
    // Undo: Ctrl+Z
    if (ctrl && key === 'z' && !shift) {
      e.preventDefault();
      store.undo();
      return;
    }
    
    // Redo: Ctrl+Shift+Z
    if (ctrl && key === 'z' && shift) {
      e.preventDefault();
      store.redo();
      return;
    }
    
    // Delete: Delete or Backspace
    if (key === 'delete' || key === 'backspace') {
      e.preventDefault();
      this.handleDelete();
      return;
    }
    
    // Escape: exit edit mode first, then deselect
    if (key === 'escape') {
      e.preventDefault();
      const ui = store.getState().ui;
      if (ui.editPoints) {
        store.setUI({ editPoints: false, subSelection: null, selection: null });
      } else if (ui.selection) {
        store.setUI({ selection: null, subSelection: null });
      }
      store.setActiveTool('select');
      return;
    }
    
    // G: Toggle grid
    if (key === 'g') {
      e.preventDefault();
      const grid = store.getState().ui.grid;
      store.setUI({
        grid: { ...grid, visible: !grid.visible }
      });
      return;
    }
    
    // S: Toggle snap
    if (key === 's') {
      e.preventDefault();
      const grid = store.getState().ui.grid;
      store.setUI({
        grid: { ...grid, snap: !grid.snap }
      });
      return;
    }
    
    // Number keys for tools
    switch (key) {
      case '1':
        e.preventDefault();
        store.setActiveTool('select');
        break;
      case '2':
        e.preventDefault();
        store.setActiveTool('room');
        break;
      case '3':
        e.preventDefault();
        store.setActiveTool('door');
        break;
      case '4':
        e.preventDefault();
        store.setActiveTool('window');
        break;
      case '5':
        e.preventDefault();
        store.setActiveTool('entity');
        break;
    }
  }
  
  handleDelete() {
    const state = store.getState();
    const { selection, config } = state;
    if (!selection) return;
    
    switch (selection.type) {
      case 'room':
        store.setConfig({
          rooms: config.rooms.filter(r => r.id !== selection.id)
        });
        store.pushHistory();
        break;
      case 'door':
        store.setConfig({
          doors: config.doors.filter((_, i) => i !== selection.index)
        });
        store.pushHistory();
        break;
      case 'window':
        store.setConfig({
          windows: config.windows.filter((_, i) => i !== selection.index)
        });
        store.pushHistory();
        break;
      case 'entity': {
        const idx = selection.index ?? config.entities.findIndex(e => e.entity_id === selection.id);
        if (idx >= 0) {
          store.setConfig({
            entities: config.entities.filter((_, i) => i !== idx)
          });
          store.pushHistory();
        }
        break;
      }
    }
    
    store.setUI({ selection: null });
  }
}

export const shortcuts = new ShortcutManager();
