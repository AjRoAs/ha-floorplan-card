import { store } from '../state/editor-store.js';

const STORAGE_KEY = 'floorplan-editor-state';
const IDB_NAME = 'floorplan-editor';
const IDB_STORE = 'images';
const IDB_KEY = 'background';
const AUTOSAVE_INTERVAL = 5000; // 5 seconds

export class AutoSaveManager {
  constructor() {
    this.intervalId = null;
    this.lastSavedState = null;
    this._boundSave = () => this.save();
    this._db = null;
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
    const ui = store.getState().ui;
    const bg = ui.backgroundImage || {};
    store.getFloors(); // sync working set → floors[] before saving
    const state = {
      config: store.getState().config,
      ui: {
        currentFloorIndex: ui.currentFloorIndex ?? 0,
        grid: ui.grid,
        angleSnap: ui.angleSnap,
        zoom: ui.zoom,
        pan: ui.pan,
        backgroundImage: {
          visible: bg.visible,
          opacity: bg.opacity,
          x: bg.x,
          y: bg.y,
          scaleX: bg.scaleX,
          scaleY: bg.scaleY,
          rotation: bg.rotation,
          locked: bg.locked,
          hasImage: !!bg.url
        }
      },
      timestamp: Date.now()
    };

    const stateJson = JSON.stringify(state);

    if (stateJson !== this.lastSavedState) {
      localStorage.setItem(STORAGE_KEY, stateJson);
      this.lastSavedState = stateJson;
    }
  }

  load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return null;

      const state = JSON.parse(saved);
      if (!state.config || !state.ui) {
        console.warn('Invalid saved state');
        return null;
      }

      // Validate and clean config structure
      const validConfigKeys = ['title', 'north_offset', 'rooms', 'doors', 'windows', 'entities', 'levels', 'floors', 'scale_factor'];
      const cleanConfig = {};
      for (const key in state.config) {
        if (validConfigKeys.includes(key)) {
          cleanConfig[key] = state.config[key];
        }
      }
      state.config = cleanConfig;

      return state;
    } catch (err) {
      console.error('Failed to load saved state:', err);
      return null;
    }
  }

  clear() {
    localStorage.removeItem(STORAGE_KEY);
    this.lastSavedState = null;
    this._deleteImageFromIDB();
  }

  hasSavedState() {
    return localStorage.getItem(STORAGE_KEY) !== null;
  }

  // ─── IndexedDB: Background Image Blob ───────────────────────────────────

  _openIDB() {
    return new Promise((resolve, reject) => {
      if (this._db) { resolve(this._db); return; }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => { this._db = req.result; resolve(this._db); };
      req.onerror = () => reject(req.error);
    });
  }

  async saveImageToIDB(blob) {
    try {
      const db = await this._openIDB();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, IDB_KEY);
      await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
    } catch (err) {
      console.warn('[AutoSave] Failed to save image to IndexedDB:', err);
    }
  }

  async loadImageFromIDB() {
    try {
      const db = await this._openIDB();
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      return new Promise((resolve) => {
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async _deleteImageFromIDB() {
    try {
      const db = await this._openIDB();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
    } catch { /* ignore */ }
  }
}

export const autoSave = new AutoSaveManager();
