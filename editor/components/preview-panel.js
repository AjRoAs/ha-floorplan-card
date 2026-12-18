import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { buildMockHass, getToggleableEntities, getSensorEntities } from '../utils/mock-hass.js';
import { getHass, onHassChange } from '../ha/hass-context.js';

const SYNC_DEBOUNCE_MS = 200;

export class PreviewPanel extends LitElement {
  static styles = css`
    :host { display: flex; flex-direction: column; height: 100%; background: #14171f; color: #e2e8f0; }
    .toolbar {
      display: flex; gap: 6px; padding: 7px 12px;
      background: #171a21;
      border-bottom: 1px solid #262c3a; align-items: center; flex-wrap: wrap;
    }
    .toolbar button {
      padding: 5px 10px; background: #1e2432; border: 1px solid #2e3748;
      border-radius: 6px; color: #cbd5e1; cursor: pointer; font-size: 11px; font-weight: 600;
    }
    .toolbar button:hover { background: #293245; color: #fff; }
    .toolbar button.active { background: #2563eb; border-color: #3b82f6; color: white; }
    .preview-container {
      flex: 1; position: relative; overflow: hidden; background: #0f131a;
      border: 1px solid #262c3a; border-radius: 10px; margin: 8px;
    }
    .empty { display: flex; align-items: center; justify-content: center; height: 100%; color: #64748b; font-size: 13px; }

    .entities-section {
      border-top: 1px solid #262c3a; background: #171a21; padding: 8px 12px; max-height: 185px;
      overflow-y: auto; scrollbar-width: thin; scrollbar-color: #334155 transparent;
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
    _cardLoaded: { state: true },
    _entityOverrides: { state: true },
    _toggleables: { state: true },
    _sensors: { state: true },
    _hasEntities: { state: true }
  };

  constructor() {
    super();
    this._cardLoaded = false;
    this._entityOverrides = {};
    this._toggleables = [];
    this._sensors = [];
    this._hasEntities = false;
    this._syncTimer = null;
    this._cardEl = null;

    this._onStoreChange = (e) => {
      if (e.detail.type === 'config') {
        this._scheduleSync();
        this._updateEntityLists();
      }
      if (e.detail.type === 'ui') {
        this._syncSelectionToCard();
      }
    };
  }

  async connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
    this._offHass = onHassChange(() => {
      if (this._cardEl && getHass()) this._cardEl.hass = getHass();
      this.requestUpdate();
    });
    await this._loadCard();
    this._updateEntityLists();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    this._offHass?.();
    if (this._syncTimer) clearTimeout(this._syncTimer);
    if (this._cardEl) this._cardEl.removeEventListener('floorplan-select', this._handleFloorplanSelect);
  }

  async _loadCard() {
    try {
      // Inside HA the card is already registered; re-importing by bare path would load the entry
      // a second time when HACS serves it with a ?hacstag= query.
      if (!customElements.get('floorplan-card')) await import('../../src/main.js');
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

    // Build floorplan object matching modern card schema (floorplan: { rooms/floors, aesthetics }, entities: [])
    if (floors?.length > 1) {
      cardConfig.floorplan = {
        floors: floors.map((f) => ({
          id: f.id,
          name: f.name,
          elevation: f.elevation,
          height: f.height,
          rooms: f.rooms || [],
          doors: f.doors || [],
          windows: f.windows || [],
          aesthetics: f.aesthetics || [],
        })),
      };
      cardConfig.entities = floors.flatMap((f) => f.entities || []);
    } else if (floors?.length === 1) {
      cardConfig.floorplan = {
        rooms: floors[0].rooms || [],
        doors: floors[0].doors || [],
        windows: floors[0].windows || [],
        aesthetics: floors[0].aesthetics || [],
      };
      cardConfig.entities = floors[0].entities || [];
    } else {
      cardConfig.floorplan = {
        rooms: config.rooms || [],
        doors: config.doors || [],
        windows: config.windows || [],
        aesthetics: config.aesthetics || [],
      };
      cardConfig.entities = config.entities || [];
    }

    try {
      this._cardEl.setConfig(cardConfig);
    } catch (err) {
      // Config may be invalid while editing, that's OK
    }

    // Embedded in Home Assistant: real states; standalone: mock states
    this._cardEl.hass = getHass() ?? buildMockHass(config, this._entityOverrides);
    this._syncSelectionToCard();
  }

  _toggleEntity(entityId) {
    const current = this._getEntityState(entityId);
    const domain = entityId.split('.')[0];
    let newState;
    if (domain === 'cover') {
      newState = current === 'open' ? 'closed' : 'open';
    } else if (domain === 'climate') {
      newState = current === 'off' ? 'heat' : 'off';
    } else {
      newState = current === 'on' ? 'off' : 'on';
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
    if (domain === 'climate') return 'heat';
    if (domain === 'cover') return 'closed';
    return 'off';
  }

  render() {
    return html`
      <div class="toolbar">
        <span style="flex:1"></span>
        <button @click="${() => this._pushConfigToCard()}" title="${t('editor.preview.refreshTip')}">⟳ ${t('editor.preview.refresh')}</button>
      </div>

      <div class="preview-container">
        ${!this._cardLoaded ? html`<div class="empty">${t('editor.preview.loading')}</div>` : ''}
      </div>

      ${this._hasEntities && !getHass() ? html`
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
