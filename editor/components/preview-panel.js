import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { buildMockHass, getToggleableEntities, getSensorEntities } from '../utils/mock-hass.js';

const SYNC_DEBOUNCE_MS = 200;

export class PreviewPanel extends LitElement {
  static styles = css`
    :host { display: flex; flex-direction: column; height: 100%; color: #e5e5e5; }
    .toolbar {
      display: flex; gap: 6px; padding: 8px 12px;
      border-bottom: 1px solid #333; align-items: center; flex-wrap: wrap;
    }
    .toolbar button {
      padding: 4px 10px; background: #333; border: 1px solid #444;
      border-radius: 4px; color: #ccc; cursor: pointer; font-size: 11px;
    }
    .toolbar button:hover { background: #444; }
    .toolbar button.active { background: #0d47a1; border-color: #1565c0; color: white; }
    .preview-container {
      flex: 1; position: relative; overflow: hidden; background: #111;
      border-radius: 8px; margin: 8px;
    }
    .empty { display: flex; align-items: center; justify-content: center; height: 100%; color: #555; font-size: 13px; }

    .entities-section {
      border-top: 1px solid #333; padding: 8px 12px; max-height: 200px;
      overflow-y: auto; scrollbar-width: thin; scrollbar-color: #444 transparent;
    }
    .entities-section::-webkit-scrollbar { width: 6px; }
    .entities-section::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
    .section-title { font-size: 10px; text-transform: uppercase; color: #666; margin-bottom: 6px; }
    .entity-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 4px 0; font-size: 12px;
    }
    .entity-id { color: #aaa; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .toggle-btn {
      padding: 3px 10px; border-radius: 3px; border: none;
      cursor: pointer; font-size: 11px; min-width: 40px; text-align: center;
    }
    .toggle-btn.on { background: #22c55e; color: white; }
    .toggle-btn.off { background: #444; color: #888; }
    .sensor-input {
      width: 50px; padding: 2px 6px; background: #333; border: 1px solid #444;
      border-radius: 3px; color: #ccc; font-size: 11px; text-align: right;
    }
    .sensor-input:focus { border-color: #1565c0; outline: none; }
  `;

  static properties = {
    _viewMode: { state: true },
    _cardLoaded: { state: true },
    _entityOverrides: { state: true },
    _toggleables: { state: true },
    _sensors: { state: true },
    _hasEntities: { state: true }
  };

  constructor() {
    super();
    this._viewMode = '2D';
    this._cardLoaded = false;
    this._entityOverrides = {};
    this._toggleables = [];
    this._sensors = [];
    this._hasEntities = false;
    this._syncTimer = null;
    this._cardEl = null;

    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config') {
        this._scheduleSync();
        this._updateEntityLists();
      }
      if (e.detail.type === 'ui') {
        this._syncSelectionToCard();
      }
    });
  }

  async connectedCallback() {
    super.connectedCallback();
    await this._loadCard();
    this._updateEntityLists();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._syncTimer) clearTimeout(this._syncTimer);
    if (this._cardEl) this._cardEl.removeEventListener('floorplan-select', this._handleFloorplanSelect);
  }

  async _loadCard() {
    try {
      await import('../../src/main.js');
      this._cardLoaded = true;
      await this.updateComplete;
      this._createCard();
    } catch (err) {
      console.warn('[PreviewPanel] Failed to load card:', err);
    }
  }

  _createCard() {
    const container = this.shadowRoot?.querySelector('.preview-container');
    if (!container || this._cardEl) return;

    this._cardEl = document.createElement('floorplan-card');
    this._cardEl.style.width = '100%';
    this._cardEl.style.height = '100%';
    this._cardEl.style.display = 'block';
    this._cardEl.addEventListener('floorplan-select', this._handleFloorplanSelect);
    container.appendChild(this._cardEl);

    this._pushConfigToCard();
    this._syncSelectionToCard();
  }

  _handleFloorplanSelect = (e) => {
    const detail = e.detail || {};
    store.setUI({ selection: { type: detail.type, id: detail.id, index: detail.index } });
  };

  _syncSelectionToCard() {
    if (!this._cardEl) return;
    this._cardEl.selection = store.getState().ui.selection;
  }

  _updateEntityLists() {
    const config = store.getState().config;
    store.getFloors();
    this._toggleables = getToggleableEntities(config);
    this._sensors = getSensorEntities(config);
    this._hasEntities = this._toggleables.length > 0 || this._sensors.length > 0;
  }

  _scheduleSync() {
    if (this._syncTimer) clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => this._pushConfigToCard(), SYNC_DEBOUNCE_MS);
  }

  _pushConfigToCard() {
    if (!this._cardEl) return;
    const config = store.getState().config;
    
    // Sync floors before building card config
    const floors = store.getFloors();

    const cardConfig = {
      type: 'custom:floorplan-card',
      title: config.title || 'Preview',
      north_offset: config.north_offset || 0,
    };

    // Build floorplan object with proper structure
    if (floors?.length > 1) {
      cardConfig.levels = floors.length;
      cardConfig.floors = floors;
    } else if (floors?.length === 1) {
      // Single floor: use its data (which is synced from working set)
      cardConfig.floorplan = {
        rooms: floors[0].rooms || [],
        doors: floors[0].doors || [],
        windows: floors[0].windows || []
      };
      cardConfig.entities = floors[0].entities || [];
    } else {
      // No floors: use working set directly
      cardConfig.floorplan = {
        rooms: config.rooms || [],
        doors: config.doors || [],
        windows: config.windows || []
      };
      cardConfig.entities = config.entities || [];
    }

    try {
      this._cardEl.setConfig(cardConfig);
    } catch (err) {
      // Config may be invalid while editing, that's OK
    }

    this._cardEl.hass = buildMockHass(config, this._entityOverrides);
    this._syncSelectionToCard();
  }

  _toggleEntity(entityId) {
    const current = this._entityOverrides[entityId];
    const domain = entityId.split('.')[0];
    let newState;
    if (domain === 'cover') {
      newState = (current === 'open' || current === undefined) ? 'closed' : 'open';
    } else {
      newState = (current === 'on') ? 'off' : (current === undefined ? 'off' : 'on');
    }
    this._entityOverrides = { ...this._entityOverrides, [entityId]: newState };
    this._pushConfigToCard();
  }

  _updateSensor(entityId, value) {
    this._entityOverrides = { ...this._entityOverrides, [entityId]: value };
    this._pushConfigToCard();
  }

  _getEntityState(entityId) {
    if (this._entityOverrides[entityId] !== undefined) return this._entityOverrides[entityId];
    const domain = entityId.split('.')[0];
    if (domain === 'light') return 'on';
    if (domain === 'cover') return 'closed';
    return 'off';
  }

  render() {
    return html`
      <div class="toolbar">
        <button class="${this._viewMode === '2D' ? 'active' : ''}"
                @click="${() => this._viewMode = '2D'}">2D</button>
        <button class="${this._viewMode === '3D' ? 'active' : ''}"
                @click="${() => this._viewMode = '3D'}">3D</button>
        <span style="flex:1"></span>
        <button @click="${() => this._pushConfigToCard()}" title="${t('editor.preview.refreshTip')}">⟳ ${t('editor.preview.refresh')}</button>
      </div>

      <div class="preview-container">
        ${!this._cardLoaded ? html`<div class="empty">${t('editor.preview.loading')}</div>` : ''}
      </div>

      ${this._hasEntities ? html`
        <div class="entities-section">
          <div class="section-title">${t('editor.preview.mockStates')}</div>
          ${this._toggleables.map(ent => {
            const st = this._getEntityState(ent.entity_id);
            const isOn = st === 'on' || st === 'open';
            return html`
              <div class="entity-row">
                <span class="entity-id" title="${ent.entity_id}">${ent.entity_id}</span>
                <button class="toggle-btn ${isOn ? 'on' : 'off'}"
                        @click="${() => this._toggleEntity(ent.entity_id)}">
                  ${isOn ? t('common.on') : t('common.off')}
                </button>
              </div>
            `;
          })}
          ${this._sensors.map(ent => {
            const val = this._entityOverrides[ent.entity_id] ?? '22.5';
            return html`
              <div class="entity-row">
                <span class="entity-id" title="${ent.entity_id}">${ent.entity_id}</span>
                <input type="number" step="0.5" class="sensor-input"
                       .value="${val}"
                       @change="${e => this._updateSensor(ent.entity_id, e.target.value)}" />
              </div>
            `;
          })}
        </div>
      ` : ''}
    `;
  }
}
customElements.define('preview-panel', PreviewPanel);
