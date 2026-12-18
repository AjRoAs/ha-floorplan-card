import { store } from '../state/editor-store.js';

function isEditableTarget(e) {
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  for (const el of path) {
    if (!el || el === window || el === document) continue;
    const tag = el.tagName?.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (el.isContentEditable) return true;
    if (el.classList?.contains('cm-editor') || el.classList?.contains('cm-content')) return true;
  }
  return false;
}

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
    // Respect inputs, textareas, selects, and CodeMirror inside Shadow DOM
    if (isEditableTarget(e)) return;

    const key = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    const shift = e.shiftKey;
    const alt = e.altKey;

    // Undo: Ctrl+Z
    if (ctrl && key === 'z' && !shift) {
      e.preventDefault();
      store.undo();
      return;
    }

    // Redo: Ctrl+Shift+Z or Ctrl+Y
    if ((ctrl && key === 'z' && shift) || (ctrl && key === 'y')) {
      e.preventDefault();
      store.redo();
      return;
    }

    // Ctrl+A: select all vertices/walls in active room (editPoints mode)
    if (ctrl && key === 'a') {
      const ui = store.getState().ui;
      if (ui.editPoints && ui.selection?.type === 'room') {
        e.preventDefault();
        const room = store.getState().config.rooms.find((r) => r.id === ui.selection.id);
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

    // Ctrl+C: copy selection; Ctrl+V: paste centred on the cursor, Ctrl+Shift+V: paste offset in place
    if (ctrl && key === 'c') {
      if (store.copySelection()) e.preventDefault();
      return;
    }
    if (ctrl && key === 'v') {
      e.preventDefault();
      store.pasteClipboard(shift ? null : store.getState().ui.mousePos);
      return;
    }

    // Ctrl+G: group / ungroup the selection (overrides the browser's find-next)
    if (ctrl && key === 'g') {
      e.preventDefault();
      store.toggleGroupSelection();
      return;
    }

    // Ctrl+D: duplicate selected element(s) or clear multi-sub-selection
    if (ctrl && key === 'd') {
      e.preventDefault();
      const ui = store.getState().ui;
      if (ui.multiSubSelection?.length > 0) {
        store.clearMultiSubSelection();
      } else if (ui.multiSelection?.length > 0) {
        store.duplicateMultiSelection();
      } else if (ui.selection) {
        store.duplicateSelection?.();
      }
      return;
    }

    // Do not intercept browser shortcuts (Ctrl+S, Ctrl+G, Ctrl+1..6, Alt+...)
    if (ctrl || alt) return;

    // Arrow keys: nudge selected element(s)
    if (key === 'arrowup' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowright') {
      const ui = store.getState().ui;
      if (ui.selection || ui.multiSelection?.length > 0) {
        e.preventDefault();
        const step = shift ? 1 : (ui.grid?.snap ? (ui.grid?.size || 10) : 5);
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
        const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
        store.nudgeSelection(dx, dy);
        return;
      }
    }

    // Q / E: rotate selected element(s) by -15/+15 deg (Shift: -90/+90 deg)
    if (key === 'q' || key === 'e') {
      const ui = store.getState().ui;
      if (ui.selection || ui.multiSelection?.length > 0) {
        e.preventDefault();
        const step = shift ? 90 : 15;
        store.rotateSelection(key === 'q' ? -step : step);
        return;
      }
    }

    // R: toggle editPoints on selected room, or rotate +90 deg on selected object
    if (key === 'r') {
      const ui = store.getState().ui;
      if (ui.selection?.type === 'room') {
        e.preventDefault();
        store.setUI({ editPoints: !ui.editPoints, subSelection: null });
        return;
      } else if (ui.selection || ui.multiSelection?.length > 0) {
        e.preventDefault();
        store.rotateSelection(90);
        return;
      }
    }

    // L: lock / unlock the selected element(s)
    if (key === 'l') {
      const ui = store.getState().ui;
      if (ui.selection || ui.multiSelection?.length > 0) {
        e.preventDefault();
        store.toggleLockSelection();
        return;
      }
    }

    // F: Fit floorplan to viewport
    if (key === 'f') {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('editor-fit-content'));
      return;
    }

    // ?: Toggle shortcuts help modal
    if (e.key === '?') {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('editor-toggle-shortcuts'));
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
      if (ui.traceMode) {
        store.setUI({ traceMode: false });
      } else if (ui.calibrationMode) {
        store.setUI({ calibrationMode: false, calibrationPoints: [] });
      } else if (ui.multiSubSelection?.length > 0) {
        store.clearMultiSubSelection();
      } else if (ui.multiSelection?.length > 0) {
        store.clearMultiSelection();
      } else if (ui.editPoints) {
        store.setUI({ editPoints: false, subSelection: null, selection: null });
      } else if (ui.selection) {
        store.setUI({ selection: null, subSelection: null });
      } else if (ui.isolatedRoomId) {
        store.setUI({ isolatedRoomId: null });
      }
      store.setActiveTool('select');
      return;
    }

    // G: Toggle grid visibility
    if (key === 'g') {
      e.preventDefault();
      const grid = store.getState().ui.grid;
      store.setUI({
        grid: { ...grid, visible: !grid.visible },
      });
      return;
    }

    // S: Toggle grid snap
    if (key === 's') {
      e.preventDefault();
      const grid = store.getState().ui.grid;
      store.setUI({
        grid: { ...grid, snap: !grid.snap },
      });
      return;
    }

    // Number keys (and V alias) for tools
    switch (key) {
      case '1':
      case 'v':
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
    const ui = store.getState().ui;
    if (ui.multiSubSelection?.length > 0) {
      store.deleteMultiSubSelection();
    } else if (ui.multiSelection?.length > 0) {
      store.deleteMultiSelection();
    } else {
      store.deleteSelection();
    }
  }
}

export const shortcuts = new ShortcutManager();
