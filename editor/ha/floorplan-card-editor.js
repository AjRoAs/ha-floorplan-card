import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { history } from '../state/history.js';
import { parseCardConfig } from '../utils/yaml-parser.js';
import { configToCardObject } from '../utils/yaml-serializer.js';
import { setHass } from './hass-context.js';
import { t, detectLanguage } from '../../src/i18n/index.js';
import '../editor-app.js';

const GEOMETRY_KEYS = ['rooms', 'doors', 'windows', 'floors', 'aesthetics'];
const EMIT_DEBOUNCE_MS = 120;

/**
 * Merge the editor output onto the original Lovelace config so keys the editor does not model
 * (view_layout, grid_options, card_mod, unknown floorplan options...) survive a save.
 * @param {Object} original - config last received from Home Assistant
 * @param {Object} editorConfig - store config (internal flat format)
 * @returns {Object} new card config
 */
export function buildCardConfig(original, editorConfig) {
  const out = configToCardObject(editorConfig);
  const result = { ...original };
  // Root-level geometry is a legacy layout the card normalizes; the editor writes it nested.
  for (const key of GEOMETRY_KEYS) delete result[key];

  const floorplan = { ...(original.floorplan || {}) };
  for (const key of GEOMETRY_KEYS) delete floorplan[key];
  Object.assign(floorplan, out.floorplan);

  result.type = original.type || out.type;
  if (out.title || 'title' in original) result.title = out.title;
  if (out.north_offset || 'north_offset' in original) result.north_offset = out.north_offset;
  if (out.default_view) result.default_view = out.default_view;
  else delete result.default_view;
  result.floorplan = floorplan;
  result.entities = out.entities ?? [];
  // Drop undefined-valued keys: HA dumps this object to YAML and stores it as JSON
  return JSON.parse(JSON.stringify(result));
}

function countRawRooms(config) {
  const fp = config?.floorplan || config || {};
  if (Array.isArray(fp.floors) && fp.floors.length) {
    return fp.floors.reduce((n, f) => n + (Array.isArray(f?.rooms) ? f.rooms.length : 0), 0);
  }
  return Array.isArray(fp.rooms) ? fp.rooms.length : 0;
}

function countRooms(parsed) {
  return parsed.floors.length
    ? parsed.floors.reduce((n, f) => n + f.rooms.length, 0)
    : parsed.rooms.length;
}

/**
 * Lovelace card editor (returned by FloorplanCard.getConfigElement()).
 * Contract: HA sets `hass` and calls setConfig(config); edits are reported with a
 * bubbling, composed `config-changed` event carrying `{ config }`.
 */
export class FloorplanCardEditor extends LitElement {
  static properties = {
    _error: { state: true },
    _fullscreen: { state: true },
  };

  static styles = css`
    :host { display: block; }
    .bar {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      font-size: 13px;
      color: var(--secondary-text-color, #64748b);
    }
    .bar span { flex: 1; }
    button {
      font: inherit;
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid var(--divider-color, #cbd5e1);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color, #0f172a);
      cursor: pointer;
    }
    .frame {
      display: flex;
      flex-direction: column;
      height: 70vh;
      min-height: 480px;
      border-radius: 8px;
      overflow: hidden;
      background: #12151c;
    }
    .frame.fs {
      position: fixed;
      inset: 0;
      z-index: 2147483000;
      height: auto;
      border-radius: 0;
    }
    .frame:fullscreen { height: 100%; border-radius: 0; }
    .fs-bar {
      display: flex;
      justify-content: flex-end;
      padding: 4px 8px;
      background: #0b0e14;
    }
    .fs-bar button { background: #1e2533; color: #e2e8f0; border-color: #2b3242; }
    editor-app { flex: 1; min-height: 0; }
    .error {
      padding: 12px;
      border-radius: 6px;
      background: var(--error-color, #b91c1c);
      color: #fff;
      white-space: pre-wrap;
    }
  `;

  constructor() {
    super();
    this._config = null;
    this._lastEmittedJson = null;
    this._applying = false;
    this._emitTimer = null;
    this._error = '';
    this._fullscreen = false;
    this._onStoreChange = (e) => {
      if (e.detail?.type !== 'config' || this._applying || !this._config) return;
      clearTimeout(this._emitTimer);
      this._emitTimer = setTimeout(() => this._emitConfig(), EMIT_DEBOUNCE_MS);
    };
    this._onFullscreenChange = () => {
      this._fullscreen = document.fullscreenElement === this.shadowRoot?.querySelector('.frame');
    };
  }

  set hass(hass) {
    if (!this._hass && hass) detectLanguage(hass);
    this._hass = hass;
    setHass(hass);
  }

  get hass() {
    return this._hass;
  }

  setConfig(config) {
    // Our own config-changed echoes back through setConfig; reloading would wipe selection and undo.
    if (this._lastEmittedJson && JSON.stringify(config) === this._lastEmittedJson) {
      this._config = config;
      return;
    }
    const { config: parsed, errors } = parseCardConfig(structuredClone(config));
    // Rooms the parser rejects (no id / bad points) would vanish on the first save: refuse instead.
    if (!parsed || countRooms(parsed) !== countRawRooms(config)) {
      this._error = t('editor.ha.configError', { error: errors.join('; ') });
      return;
    }
    this._error = '';
    this._config = config;
    this._lastEmittedJson = null;
    clearTimeout(this._emitTimer);
    this._applying = true;
    try {
      store.setConfig(parsed);
      store.setUI({
        currentFloorIndex: 0,
        selection: null,
        subSelection: null,
        multiSelection: [],
        multiSubSelection: [],
      });
      history.clear();
      store.updateHistoryUI();
    } finally {
      this._applying = false;
    }
    // Frame the loaded plan once the canvas has laid out
    requestAnimationFrame(() => document.dispatchEvent(new CustomEvent('editor-fit-content')));
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
    document.addEventListener('fullscreenchange', this._onFullscreenChange);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    document.removeEventListener('fullscreenchange', this._onFullscreenChange);
    // Flush a pending edit so closing the dialog right after a drag does not lose it
    if (this._emitTimer) {
      clearTimeout(this._emitTimer);
      this._emitConfig();
    }
  }

  _emitConfig() {
    this._emitTimer = null;
    if (!this._config) return;
    const next = buildCardConfig(this._config, store.getState().config);
    const json = JSON.stringify(next);
    if (json === JSON.stringify(this._config)) return;
    this._config = next;
    this._lastEmittedJson = json;
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config: next },
      bubbles: true,
      composed: true,
    }));
  }

  async _toggleFullscreen() {
    const frame = this.shadowRoot.querySelector('.frame');
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (this._fullscreen) {
      this._fullscreen = false;
      return;
    }
    try {
      await frame.requestFullscreen();
    } catch {
      // iOS Safari and some webviews lack element fullscreen: cover the viewport instead
      this._fullscreen = true;
    }
  }

  render() {
    if (this._error) return html`<div class="error">${this._error}</div>`;
    const cssFallback = this._fullscreen && !document.fullscreenElement;
    return html`
      <div class="bar">
        <span>${t('editor.ha.hint')}</span>
        <button @click="${this._toggleFullscreen}">⛶ ${t('editor.ha.openFullscreen')}</button>
      </div>
      <div class="frame ${cssFallback ? 'fs' : ''}">
        ${this._fullscreen ? html`
          <div class="fs-bar">
            <button @click="${this._toggleFullscreen}">✕ ${t('editor.ha.exitFullscreen')}</button>
          </div>` : ''}
        <editor-app embedded></editor-app>
      </div>
    `;
  }
}

if (!customElements.get('floorplan-card-editor')) {
  customElements.define('floorplan-card-editor', FloorplanCardEditor);
}
