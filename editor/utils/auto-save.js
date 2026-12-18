import { store } from '../state/editor-store.js';

const STORAGE_KEY = 'floorplan-editor-state';
const IDB_NAME = 'floorplan-editor';
const IDB_STORE = 'images';
const IDB_KEY = 'background';
const AUTOSAVE_INTERVAL = 5000; // 5 seconds

export class AutoSaveManager {
  constructor() {
    this.intervalId = null;
    this.lastSavedPayload = null;
    this._boundSave = () => this.save();
    this._db = null;
  }

  init() {
    this.intervalId = setInterval(() => {
      this.save();
    }, AUTOSAVE_INTERVAL);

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

    const payload = {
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
          hasImage: !!bg.url,
        },
      },
    };

    const payloadJson = JSON.stringify(payload);
    if (payloadJson === this.lastSavedPayload) return;

    try {
      const toStore = JSON.stringify({ ...payload, timestamp: Date.now() });
      localStorage.setItem(STORAGE_KEY, toStore);
      this.lastSavedPayload = payloadJson;
    } catch (err) {
      console.warn('[AutoSave] Failed to write localStorage:', err);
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

      // Include aesthetics alongside all valid config keys
      const validConfigKeys = [
        'title',
        'north_offset',
        'rooms',
        'doors',
        'windows',
        'entities',
        'aesthetics',
        'levels',
        'floors',
        'scale_factor',
      ];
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
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch { /* ignore */ }
    this.lastSavedPayload = null;
    this._deleteAllImagesFromIDB();
  }

  hasSavedState() {
    try {
      return localStorage.getItem(STORAGE_KEY) !== null;
    } catch {
      return false;
    }
  }

  // ─── IndexedDB: Background Image Blobs (per floor) ──────────────────────

  _openIDB() {
    return new Promise((resolve, reject) => {
      if (this._db) {
        resolve(this._db);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        this._db = req.result;
        resolve(this._db);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async saveImageToIDB(blob, floorKey = null) {
    try {
      const db = await this._openIDB();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const key = floorKey != null ? `${IDB_KEY}_${floorKey}` : IDB_KEY;
      tx.objectStore(IDB_STORE).put(blob, key);
      await new Promise((res, rej) => {
        tx.oncomplete = res;
        tx.onerror = rej;
      });
    } catch (err) {
      console.warn('[AutoSave] Failed to save image to IndexedDB:', err);
    }
  }

  async loadImageFromIDB(floorKey = null) {
    try {
      const db = await this._openIDB();
      const tx = db.transaction(IDB_STORE, 'readonly');
      const storeObj = tx.objectStore(IDB_STORE);
      const key = floorKey != null ? `${IDB_KEY}_${floorKey}` : IDB_KEY;
      const blob = await new Promise((resolve) => {
        const req = storeObj.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
      if (blob || floorKey == null) return blob;
      // Fallback to legacy single key
      return new Promise((resolve) => {
        const req = storeObj.get(IDB_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async _deleteAllImagesFromIDB() {
    try {
      const db = await this._openIDB();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
    } catch { /* ignore */ }
  }
}

export const autoSave = new AutoSaveManager();
