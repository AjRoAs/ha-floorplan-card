import { LitElement, css, html } from "lit";
import "./components/floorplan-view-2d";
import "./components/floorplan-view-pixel";
import { getIcon, icons } from "./utils/icons";
import { resolveConfig, getFloorConfig, getItemEntities } from "./utils/configResolver";
import { FILTER_TYPES } from "./utils/filterUtils";
import { isEntityActive } from "./utils/floorplanLogic";
import { HEATMAP_LEGENDS } from "./utils/luts";
import { t, detectLanguage } from "./i18n/index.js";

// Initialize language from browser before customCards registration
detectLanguage();

function _heatmapSensorTypes() {
  return [
    { value: "temperature", label: t('common.sensor.temperature') },
    { value: "humidity", label: t('common.sensor.humidity') },
    { value: "air_quality", label: t('common.sensor.airQuality') },
    { value: "co2", label: t('common.sensor.co2') },
  ];
}

export class FloorplanCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    selection: { type: Object },
    _viewMode: { state: true },
    _viewSubMode: { state: true },
    _deviceFilters: { state: true },
    _heatmapSensorType: { state: true },
    _selectedRoom: { state: true },
    _currentFloorIndex: { state: true },
    _showAllFloors: { state: true },
    _view3DReady: { state: true },
    _view3DError: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      height: 100%;
    }
    .card {
      font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, sans-serif));
      height: 100%;
      min-height: 320px;
      display: flex;
      flex-direction: column;
      background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
      color: var(--primary-text-color, #fff);
      border-radius: var(--ha-card-border-radius, 12px);
      border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, rgba(255, 255, 255, 0.08)));
      overflow: hidden;
      box-shadow: var(--ha-card-box-shadow, none);
      position: relative;
      box-sizing: border-box;
    }
    .header {
      padding: 10px 14px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      background: rgba(0, 0, 0, 0.16);
      border-bottom: 1px solid var(--divider-color, rgba(255, 255, 255, 0.12));
    }
    .header-controls {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      flex: 1;
    }
    .card-title {
      font-size: 0.95rem;
      font-weight: 600;
      margin: 0 8px 0 0;
      color: var(--primary-text-color, #fff);
      white-space: nowrap;
    }
    .btn-group {
      display: flex;
      background: rgba(128, 128, 128, 0.16);
      border-radius: 6px;
      padding: 2px;
      gap: 2px;
    }
    button {
      background: none;
      border: none;
      color: var(--secondary-text-color, #aaa);
      padding: 5px 10px;
      font-size: 0.82rem;
      cursor: pointer;
      border-radius: 4px;
      transition: background 0.15s, color 0.15s;
    }
    button.active {
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
      font-weight: 500;
    }
    button:hover:not(.active) {
      background: rgba(128, 128, 128, 0.15);
      color: var(--primary-text-color, #fff);
    }
    .content {
      flex: 1;
      position: relative;
      overflow: hidden;
      min-height: 240px;
    }
    .heatmap-legend {
      position: absolute;
      bottom: 12px;
      right: 12px;
      z-index: 8;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      border-radius: 8px;
      background: rgba(18, 18, 22, 0.78);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #f1f5f9;
      font-size: 0.72rem;
      pointer-events: none;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
    }
    .heatmap-legend-bar {
      width: 96px;
      height: 8px;
      border-radius: 4px;
    }
    .details {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      width: min(300px, 85%);
      background: var(--ha-card-background, rgba(20, 20, 20, 0.95));
      backdrop-filter: blur(12px);
      border-left: 1px solid var(--divider-color, #333);
      padding: 16px;
      z-index: 10;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      transform: translateX(100%);
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      box-sizing: border-box;
    }
    .details.open {
      transform: translateX(0);
    }
    .details-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      flex-shrink: 0;
    }
    .details-header h3 {
      margin: 0;
      font-size: 1rem;
    }
    .details-body {
      flex: 1;
      overflow-y: auto;
      padding-right: 2px;
    }
    .close-btn {
      background: transparent;
      border: none;
      color: var(--primary-text-color, #fff);
      font-size: 1.2rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      padding: 4px;
    }
    .entity-row {
      padding: 8px 10px;
      background: rgba(128, 128, 128, 0.1);
      border-radius: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      transition: background 0.15s;
    }
    .entity-row:hover {
      background: rgba(128, 128, 128, 0.18);
    }
    .entity-name {
      display: flex;
      align-items: center;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 0.85rem;
    }
    .icon {
      width: 20px;
      height: 20px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-right: 8px;
    }
    .filters-panel {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      padding: 2px 0;
    }
    .filter-label {
      font-size: 0.75rem;
      color: var(--secondary-text-color, #888);
      margin-right: 4px;
    }
    .filter-checkbox {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.78rem;
      cursor: pointer;
      color: var(--secondary-text-color, #aaa);
      user-select: none;
    }
    .filter-checkbox input {
      margin: 0;
      accent-color: var(--primary-color, #03a9f4);
    }
    .filter-checkbox:has(input:checked) {
      color: var(--primary-text-color, #fff);
    }
    .heatmap-select {
      background: rgba(128, 128, 128, 0.16);
      border: 1px solid var(--divider-color, #444);
      border-radius: 4px;
      color: var(--primary-text-color, #fff);
      padding: 4px 8px;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .heatmap-select option {
      background: var(--ha-card-background, #1c1c1c);
      color: var(--primary-text-color, #fff);
    }
    .toggle-btn {
      background: rgba(128, 128, 128, 0.18);
      border: 1px solid rgba(128, 128, 128, 0.3);
      color: var(--primary-text-color, #fff);
      padding: 3px 8px;
      font-size: 0.72rem;
      border-radius: 4px;
      cursor: pointer;
      transition: background 0.15s;
    }
    .toggle-btn.on {
      background: var(--primary-color, #03a9f4);
      border-color: transparent;
      color: #fff;
    }
    .toggle-btn:hover {
      background: var(--primary-color, #03a9f4);
      color: #fff;
    }
  `;

  constructor() {
    super();
    this._viewMode = "3D";
    this._viewSubMode = "devices";
    this._deviceFilters = Object.fromEntries(FILTER_TYPES.map((f) => [f, true]));
    this._heatmapSensorType = "temperature";
    this._selectedRoom = null;
    this._currentFloorIndex = 0;
    this._showAllFloors = false;
    this._view3DReady = false;
    this._view3DLoading = false;
    this._view3DError = false;
    this._useMockData = false;
    this._trackedEntityIds = new Set();
    this._lastHassSnapshot = new Map();
    this._lastDarkMode = undefined;
    this._lastLang = undefined;
  }

  // HA Lovelace API: card size for Masonry layout (units of 50px)
  getCardSize() {
    return 6;
  }

  // HA Lovelace API (2024.8+/2026): grid sizing for Sections layout (12-col grid)
  getGridOptions() {
    return {
      columns: 12,
      rows: 6,
      min_columns: 4,
      min_rows: 4,
    };
  }

  // HA Lovelace API: stub config for visual card picker
  static getStubConfig(_hass, _entities) {
    return {
      title: t('card.name'),
      north_offset: 0,
      floorplan: { rooms: [], windows: [], doors: [] },
      entities: [],
    };
  }

  // HA Lovelace API: setConfig with validation
  setConfig(config) {
    if (!config) {
      throw new Error(t('card.error.configRequired'));
    }
    const fp = config.floorplan || {};
    if (!fp.rooms && (!fp.floors || !Array.isArray(fp.floors) || fp.floors.length === 0)) {
      throw new Error(t('card.error.roomsRequired'));
    }
    this.config = config;
  }

  /**
   * Collect all entity IDs referenced by the resolved config (entities, doors, windows, sun).
   */
  _rebuildTrackedEntities() {
    const ids = new Set(['sun.sun']);
    const cfg = this._resolvedConfig;
    if (!cfg) {
      this._trackedEntityIds = ids;
      return;
    }
    for (const floor of cfg.floors || []) {
      for (const e of floor.entities || []) {
        if (e.entity_id) ids.add(e.entity_id);
      }
      for (const d of floor.doors || []) {
        for (const eid of getItemEntities(d)) ids.add(eid);
      }
      for (const w of floor.windows || []) {
        for (const eid of getItemEntities(w)) ids.add(eid);
      }
    }
    this._trackedEntityIds = ids;
  }

  /**
   * Skip unnecessary re-renders when Home Assistant broadcasts unrelated entity updates.
   */
  shouldUpdate(changed) {
    if (changed.size === 1 && changed.has('hass') && this._resolvedConfig) {
      const hass = this.hass;
      if (!hass) return false;
      const darkMode = hass.themes?.darkMode;
      const lang = hass.locale?.language || hass.selectedLanguage || hass.language;
      if (darkMode !== this._lastDarkMode || lang !== this._lastLang) {
        this._lastDarkMode = darkMode;
        this._lastLang = lang;
        return true;
      }
      const states = hass.states;
      if (!states) return false;
      let relevantChanged = false;
      for (const id of this._trackedEntityIds) {
        const nextState = states[id];
        if (nextState !== this._lastHassSnapshot.get(id)) {
          relevantChanged = true;
          this._lastHassSnapshot.set(id, nextState);
        }
      }
      return relevantChanged;
    }
    return true;
  }

  willUpdate(changed) {
    // Use mock data only in standalone dev mode (not in editor preview)
    if (import.meta.env.DEV && !this.config && !this._useMockData) {
      this._useMockData = true;
      import("./mockData").then(({ MOCK_CONFIG, MOCK_HASS }) => {
        if (!this.config) {
          this.hass = MOCK_HASS;
          this.config = MOCK_CONFIG;
        }
      });
    }

    if (changed.has('hass') && this.hass) {
      detectLanguage(this.hass);
      this._lastDarkMode = this.hass.themes?.darkMode;
      this._lastLang = this.hass.locale?.language || this.hass.selectedLanguage || this.hass.language;
      if (this.hass.states) {
        for (const id of this._trackedEntityIds) {
          this._lastHassSnapshot.set(id, this.hass.states[id]);
        }
      }
    }
    if (changed.has('config')) {
      this._resolvedConfig = resolveConfig(this.config);
      this._rebuildTrackedEntities();
      this._lastHassSnapshot.clear();
      if (this.hass?.states) {
        for (const id of this._trackedEntityIds) {
          this._lastHassSnapshot.set(id, this.hass.states[id]);
        }
      }
      // Clamp floor index and clear stale selection when config changes
      const maxFloor = Math.max(0, (this._resolvedConfig?.levels || 1) - 1);
      if (this._currentFloorIndex > maxFloor) {
        this._currentFloorIndex = 0;
      }
      if (this._selectedRoom) {
        const floor = getFloorConfig(this._resolvedConfig, this._currentFloorIndex);
        if (!floor?.rooms?.some((r) => r.id === this._selectedRoom.id)) {
          this._selectedRoom = null;
        }
      }
    }
    if (changed.has('config') || changed.has('_currentFloorIndex')) {
      this._floorConfig = this._resolvedConfig
        ? getFloorConfig(this._resolvedConfig, this._currentFloorIndex)
        : null;
    }
    if (this._viewMode === '3D' && !this._view3DReady && !this._view3DLoading && !this._view3DError) {
      this._loadView3D();
    }
  }

  async _loadView3D() {
    this._view3DLoading = true;
    try {
      await import('./components/floorplan-view-3d');
      this._view3DReady = true;
    } catch (err) {
      console.error('[FloorplanCard] Failed to load 3D view, falling back to 2D:', err);
      this._view3DError = true;
      this._viewMode = '2D';
    } finally {
      this._view3DLoading = false;
    }
  }

  _handleWebGLError() {
    this._view3DError = true;
    this._viewMode = '2D';
  }

  /** Format entity display name using HA 2025+ formatEntityName when available */
  _formatEntityName(entity, stateObj) {
    if (entity.name_override) return entity.name_override;
    if (stateObj && typeof this.hass?.formatEntityName === 'function') {
      try {
        const formatted = this.hass.formatEntityName(stateObj);
        if (formatted) return formatted;
      } catch { /* fallback below */ }
    }
    return stateObj?.attributes?.friendly_name || entity.entity_id;
  }

  /** Format entity state using HA 2024+ formatEntityState when available */
  _formatEntityState(stateObj) {
    if (!stateObj) return t('common.na');
    if (typeof this.hass?.formatEntityState === 'function') {
      try {
        return this.hass.formatEntityState(stateObj);
      } catch { /* fallback below */ }
    }
    const unit = stateObj.attributes?.unit_of_measurement || '';
    return unit ? `${stateObj.state} ${unit}` : String(stateObj.state);
  }

  render() {
    const statesObj = this.hass?.states || {};

    if (!this.config) {
      return html`<div class="card"><p style="padding:16px;opacity:0.6">${t('card.error.noConfig')}</p></div>`;
    }
    const cfg = this._resolvedConfig;
    const floorConfig = this._floorConfig;
    const legend = HEATMAP_LEGENDS[this._heatmapSensorType] || HEATMAP_LEGENDS.temperature;

    return html`
      <div class="card">
        <div class="header">
          <div class="header-controls">
            ${cfg.title ? html`<span class="card-title">${cfg.title}</span>` : ''}
            ${cfg.levels > 1
              ? html`
                  <div class="btn-group">
                    ${cfg.floors.map(
                      (f, i) => html`
                        <button
                          class="${this._currentFloorIndex === i ? "active" : ""}"
                          @click="${() => this._selectFloor(i)}"
                          title="${f.name}"
                        >
                          ${f.name}
                        </button>
                      `
                    )}
                  </div>
                  ${this._viewMode === '3D' ? html`
                    <button
                      class="${this._showAllFloors ? 'active' : ''}"
                      @click="${() => (this._showAllFloors = !this._showAllFloors)}"
                      title="${this._showAllFloors ? t('card.showActiveFloor') : t('card.showAllFloors')}"
                      style="font-size:0.75rem"
                    >
                      ${this._showAllFloors ? '⊞' : '⊟'} ${t('card.allFloors')}
                    </button>
                  ` : ''}
                `
              : ""}
            <div class="btn-group">
              <button
                class="${this._viewMode === "2D" ? "active" : ""}"
                @click="${() => (this._viewMode = "2D")}"
              >
                2D
              </button>
              ${!this._view3DError ? html`
                <button
                  class="${this._viewMode === "3D" ? "active" : ""}"
                  @click="${() => (this._viewMode = "3D")}"
                >
                  3D
                </button>
              ` : ''}
              <button
                class="${this._viewMode === "PIXEL" ? "active" : ""}"
                @click="${() => (this._viewMode = "PIXEL")}"
                title="${t('card.view.pixelTip')}"
              >
                ${t('card.view.pixel')}
              </button>
            </div>
            <div class="filters-panel">
              <div class="btn-group">
                <button
                  class="${this._viewSubMode === "devices" ? "active" : ""}"
                  @click="${() => (this._viewSubMode = "devices")}"
                >
                  ${t('card.tab.devices')}
                </button>
                <button
                  class="${this._viewSubMode === "heatmap" ? "active" : ""}"
                  @click="${() => (this._viewSubMode = "heatmap")}"
                >
                  ${t('card.tab.heatmap')}
                </button>
              </div>
              ${this._viewSubMode === "devices"
                ? html`
                    ${FILTER_TYPES.map(
                      (f) => html`
                        <label class="filter-checkbox">
                          <input
                            type="checkbox"
                            ?checked="${this._deviceFilters[f]}"
                            @change="${(e) =>
                              (this._deviceFilters = {
                                ...this._deviceFilters,
                                [f]: e.target.checked,
                              })}"
                          />
                          ${t(`common.entityType.${f}`)}
                        </label>
                      `
                    )}
                  `
                : html`
                    <label class="filter-label">${t('card.label.sensor')}</label>
                    <select
                      class="heatmap-select"
                      .value="${this._heatmapSensorType}"
                      @change="${(e) => (this._heatmapSensorType = e.target.value)}"
                    >
                      ${_heatmapSensorTypes().map(
                        (opt) => html`
                          <option value="${opt.value}">${opt.label}</option>
                        `
                      )}
                    </select>
                  `}
            </div>
          </div>
        </div>

        <div class="content">
          ${this._viewMode === "3D"
            ? (this._view3DReady
              ? html`<floorplan-view-3d
                    .config="${floorConfig}"
                    .hass="${this.hass}"
                    .entities="${statesObj}"
                    .viewSubMode="${this._viewSubMode}"
                    .deviceFilters="${this._deviceFilters}"
                    .heatmapSensorType="${this._heatmapSensorType}"
                    .selectedRoomId="${this._selectedRoom?.id}"
                    .allFloors="${cfg.floors || []}"
                    .showAllFloors="${this._showAllFloors}"
                    .activeFloorIndex="${this._currentFloorIndex}"
                    @room-select="${this._handleRoomSelect}"
                    @webgl-error="${this._handleWebGLError}"
                  ></floorplan-view-3d>`
              : html`<div style="display:flex;align-items:center;justify-content:center;height:100%;opacity:0.5">${t('card.loading3d')}</div>`)
            : this._viewMode === "PIXEL"
              ? html`<floorplan-view-pixel
                    .config="${floorConfig}"
                    .hass="${this.hass}"
                    .entities="${statesObj}"
                    .viewSubMode="${this._viewSubMode}"
                    .deviceFilters="${this._deviceFilters}"
                    .heatmapSensorType="${this._heatmapSensorType}"
                    .selectedRoomId="${this._selectedRoom?.id}"
                    .editorSelection="${this.selection}"
                    @room-select="${this._handleRoomSelect}"
                    @floorplan-select="${this._handleFloorplanSelect}"
                    @entity-interact="${this._handleEntityInteract}"
                  ></floorplan-view-pixel>`
              : html`<floorplan-view-2d
                    .config="${floorConfig}"
                    .hass="${this.hass}"
                    .entities="${statesObj}"
                    .viewSubMode="${this._viewSubMode}"
                    .deviceFilters="${this._deviceFilters}"
                    .heatmapSensorType="${this._heatmapSensorType}"
                    .selectedRoomId="${this._selectedRoom?.id}"
                    .editorSelection="${this.selection}"
                    @room-select="${this._handleRoomSelect}"
                    @floorplan-select="${this._handleFloorplanSelect}"
                    @entity-interact="${this._handleEntityInteract}"
                  ></floorplan-view-2d>`}

          ${this._viewSubMode === 'heatmap' ? html`
            <div class="heatmap-legend" aria-hidden="true">
              <span>${legend.min}${legend.unit}</span>
              <div class="heatmap-legend-bar" style="background: ${legend.gradient}"></div>
              <span>${legend.max}${legend.unit}</span>
            </div>
          ` : ''}
        </div>

        <div class="details ${this._selectedRoom ? "open" : ""}">
          <div class="details-header">
            <h3>${this._selectedRoom?.name}</h3>
            <button
              class="close-btn"
              @click="${() => (this._selectedRoom = null)}"
              aria-label="${t('common.cancel')}"
            >
              ${icons.close}
            </button>
          </div>

          <div class="details-body">
            ${this._selectedRoom
              ? html`
                  ${floorConfig.entities
                    .filter((e) => e.room === this._selectedRoom.id)
                    .map((e) => {
                      const stateObj = statesObj[e.entity_id];
                      const isActive = isEntityActive(stateObj);
                      const isUnavailable = !stateObj || stateObj.state === 'unavailable' || stateObj.state === 'unknown';
                      return html`
                        <div class="entity-row"
                          @click="${() => this._openMoreInfo(e.entity_id)}"
                          style="cursor: pointer;"
                        >
                          <span class="entity-name">
                            <span
                              class="icon"
                              style="color:${isActive ? "#fbbf24" : (isUnavailable ? "#555" : "#aaa")}"
                            >
                              ${getIcon(e.entity_id, isActive)}
                            </span>
                            ${this._formatEntityName(e, stateObj)}
                          </span>
                          <span style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                            <strong style="font-size:0.82rem">${this._formatEntityState(stateObj)}</strong>
                            ${this._isToggleable(e)
                              ? html`<button
                                  class="toggle-btn ${isActive ? 'on' : ''}"
                                  @click="${(ev) => { ev.stopPropagation(); this._toggleEntity(e); }}"
                                  title="${t('card.toggle')}"
                                >
                                  ${isActive ? t('common.on') : t('common.off')}
                                </button>`
                              : ""}
                          </span>
                        </div>
                      `;
                    })}
                  ${floorConfig.entities.filter((e) => e.room === this._selectedRoom?.id).length === 0
                    ? html`<div style="opacity:0.7; font-style:italic">
                        ${t('card.noDevices')}
                      </div>`
                    : ""}
                `
              : ""}
          </div>
        </div>
      </div>
    `;
  }

  _handleRoomSelect(e) {
    this._selectedRoom = e.detail.room;
  }

  _handleFloorplanSelect(e) {
    this.dispatchEvent(new CustomEvent('floorplan-select', { detail: e.detail, bubbles: true, composed: true }));
  }

  _handleEntityInteract(e) {
    const { entity, action } = e.detail || {};
    if (!entity?.entity_id) return;
    if (action === 'more-info') {
      this._openMoreInfo(entity.entity_id);
      return;
    }
    if (this._isToggleable(entity) && this.hass?.callService) {
      this._toggleEntity(entity);
    } else {
      this._openMoreInfo(entity.entity_id);
    }
  }

  _selectFloor(index) {
    this._currentFloorIndex = index;
    this._selectedRoom = null;
  }

  /** Open HA native more-info dialog for an entity */
  _openMoreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true,
    }));
  }

  /** Check if entity supports toggle (lights, switches, covers, fans, input_boolean) */
  _isToggleable(entity) {
    const domain = entity.entity_id?.split(".")[0];
    return ["light", "switch", "cover", "fan", "input_boolean"].includes(domain);
  }

  /** Toggle a light/switch/cover/fan via hass.callService */
  _toggleEntity(entity) {
    if (!this.hass?.callService) return;
    const domain = entity.entity_id?.split(".")[0];
    if (!domain) return;
    this.hass.callService(domain, "toggle", {
      entity_id: entity.entity_id,
    });
  }
}

if (!customElements.get("floorplan-card")) {
  customElements.define("floorplan-card", FloorplanCard);
}

// Register card in HA card picker (2025/2026 Lovelace API)
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "floorplan-card")) {
  window.customCards.push({
    type: "floorplan-card",
    name: t('card.name'),
    description: t('card.description'),
    preview: true,
    documentationURL: "https://github.com/ajroas/ha-floorplan-card/blob/main/docs/CONFIG_FORMAT.md",
  });
}

// --- Dev Mode Preview ---
if (import.meta.env.DEV) {
  const root = document.getElementById("root");
  if (root) {
    root.innerHTML = "";
    root.style.width = "100%";
    root.style.height = "100%";
    root.style.display = "block";

    const card = document.createElement("floorplan-card");
    card.style.width = "100%";
    card.style.height = "100%";
    card.style.display = "block";
    root.appendChild(card);
  }
}
