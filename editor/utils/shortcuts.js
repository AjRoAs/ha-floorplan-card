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

    // Ctrl+A: select all vertices in active room
    if (ctrl && key === 'a') {
      e.preventDefault();
      const ui = store.getState().ui;
      if (ui.editPoints && ui.selection?.type === 'room') {
        const room = store.getState().config.rooms.find(r => r.id === ui.selection.id);
        if (room) {
          const items = [];
          for (let i = 0; i < room.points.length; i++) {
            items.push({ kind: 'vertex', roomId: room.id, index: i });
          }
          for (let i = 0; i < room.points.length; i++) {
            items.push({ kind: 'wall', roomId: room.id, index: i });
          }
          store.setMultiSubSelection(items);
        }
      }
      return;
    }

    // Ctrl+D: deselect multi-selection
    if (ctrl && key === 'd') {
      e.preventDefault();
      store.clearMultiSubSelection();
      return;
    }

    // Delete: Delete or Backspace
    if (key === 'delete' || key === 'backspace') {
      e.preventDefault();
      this.handleDelete();
      return;
    }

    // Escape: clear multi-selection first, then exit edit mode, then deselect
    if (key === 'escape') {
      e.preventDefault();
      const ui = store.getState().ui;
      if (ui.multiSubSelection?.length > 0) {
        store.clearMultiSubSelection();
      } else if (ui.editPoints) {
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
      case '6':
        e.preventDefault();
        store.setActiveTool('aesthetic');
        break;
    }
  }

  handleDelete() {
    const multi = store.getState().ui.multiSubSelection;
    if (multi?.length > 0) {
      store.deleteMultiSubSelection();
    } else {
      store.deleteSelection();
    }
  }
}

export const shortcuts = new ShortcutManager();
