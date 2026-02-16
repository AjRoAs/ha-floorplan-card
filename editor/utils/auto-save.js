import { store } from '../state/editor-store.js';
import { yamlToConfig } from './yaml-parser.js';

const STORAGE_KEY = 'floorplan-editor-state';
const AUTOSAVE_INTERVAL = 5000; // 5 seconds

export class AutoSaveManager {
  constructor() {
    this.intervalId = null;
    this.lastSavedState = null;
    this._boundSave = () => this.save();
  }

  init() {
    // Start auto-save interval
    this.intervalId = setInterval(() => {
      this.save();
    }, AUTOSAVE_INTERVAL);

    // Save on page unload
    window.addEventListener('beforeunload', this._boundSave);
  }

  destroy() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    window.removeEventListener('beforeunload', this._boundSave);
  }

  save() {
    const state = {
      config: store.getState().config,
      ui: {
        grid: store.getState().ui.grid,
        angleSnap: store.getState().ui.angleSnap,
        zoom: store.getState().ui.zoom,
        pan: store.getState().ui.pan
      },
      timestamp: Date.now()
    };

    const stateJson = JSON.stringify(state);

    // Only save if changed
    if (stateJson !== this.lastSavedState) {
      localStorage.setItem(STORAGE_KEY, stateJson);
      this.lastSavedState = stateJson;
      console.log('Auto-saved at', new Date().toLocaleTimeString());
    }
  }

  load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return null;

      const state = JSON.parse(saved);

      // Validate structure
      if (!state.config || !state.ui) {
        console.warn('Invalid saved state');
        return null;
      }

      return state;
    } catch (err) {
      console.error('Failed to load saved state:', err);
      return null;
    }
  }

  clear() {
    localStorage.removeItem(STORAGE_KEY);
    this.lastSavedState = null;
  }

  hasSavedState() {
    return localStorage.getItem(STORAGE_KEY) !== null;
  }
}

export const autoSave = new AutoSaveManager();
