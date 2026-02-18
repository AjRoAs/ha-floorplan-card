import { LitElement, css, html } from "lit";
import "./components/floorplan-view-2d";
import { MOCK_CONFIG, MOCK_HASS } from "./mockData";
import { getIcon, icons } from "./utils/icons";
import { resolveConfig, getFloorConfig } from "./utils/configResolver";
import { FILTER_TYPES } from "./utils/filterUtils";
import { t, detectLanguage } from "./i18n/index.js";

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
    _filtersOpen: { state: true },
    _view3DReady: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      height: 100%;
      --ha-card-background: #1c1c1c;
      --primary-text-color: #fff;
    }
    .card {
      font-family: sans-serif;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: var(--ha-card-background);
      color: var(--primary-text-color);
      border-radius: 12px;
      overflow: hidden;
      box-shadow: var(--ha-card-box-shadow, none);
      position: relative;
    }
    .header {
      padding: 12px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(0, 0, 0, 0.2);
      border-bottom: 1px solid var(--divider-color, #333);
    }
    .btn-group {
      display: flex;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      padding: 2px;
      gap: 2px;
    }
    button {
      background: none;
      border: none;
      color: #aaa;
      padding: 6px 12px;
      font-size: 0.85rem;
      cursor: pointer;
      border-radius: 4px;
      transition: all 0.2s;
    }
    button.active {
      background: var(--primary-color, #03a9f4);
      color: white;
      font-weight: 500;
    }
    button:hover:not(.active) {
      background: rgba(255, 255, 255, 0.05);
    }
    .content {
      flex: 1;
      position: relative;
      overflow: hidden;
    }
    .details {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      width: 300px;
      background: rgba(20, 20, 20, 0.95);
      backdrop-filter: blur(10px);
      border-left: 1px solid #333;
      padding: 16px;
      z-index: 10;
      display: flex;
      flex-direction: column;
      transform: translateX(100%);
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .details.open {
      transform: translateX(0);
    }
    .details-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }
    .details-header h3 {
      margin: 0;
    }
    .close-btn {
      background: transparent;
      border: none;
      color: #fff;
      font-size: 1.2rem;
      cursor: pointer;
    }
    .entity-row {
      padding: 8px;
      background: rgba(255, 255, 255, 0.05);
      border-radius: 4px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .icon {
      width: 20px;
      height: 20px;
      display: inline-block;
      vertical-align: middle;
      margin-right: 8px;
    }
    .filters-panel {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      padding: 4px 0;
    }
    .filter-label {
      font-size: 0.75rem;
      color: #888;
      margin-right: 4px;
    }
    .filter-checkbox {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.8rem;
      cursor: pointer;
      color: #aaa;
    }
    .filter-checkbox input {
      margin: 0;
      accent-color: var(--primary-color, #03a9f4);
    }
    .filter-checkbox:has(input:checked) {
      color: var(--primary-text-color);
    }
    .heatmap-select {
      background: rgba(255,255,255,0.1);
      border: 1px solid #444;
      border-radius: 4px;
      color: var(--primary-text-color);
      padding: 4px 8px;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .toggle-btn {
      background: rgba(255,255,255,0.1);
      border: 1px solid rgba(255,255,255,0.2);
      color: var(--primary-text-color);
      padding: 2px 8px;
      font-size: 0.7rem;
      border-radius: 4px;
      cursor: pointer;
      transition: background 0.2s;
    }
    .toggle-btn:hover {
      background: var(--primary-color, #03a9f4);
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
    this._filtersOpen = false;
    this._view3DReady = false;
    this._view3DLoading = false;
    this._useMockData = false; // Will be set to true if needed
  }

  // HA Lovelace API: card size for masonry layout
  getCardSize() {
    return 6;
  }

  // HA Lovelace API: stub config for visual editor picker
  static getStubConfig() {
    return {
      title: "Floorplan",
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

  willUpdate(changed) {
    // Use mock data only in standalone dev mode (not in editor preview)
    if (import.meta.env.DEV && !this.config && !this._useMockData) {
      this._useMockData = true;
      this.hass = MOCK_HASS;
      this.config = MOCK_CONFIG;
    }
    
    if (changed.has('hass') && this.hass) {
      detectLanguage(this.hass);
    }
    if (changed.has('config')) {
      this._resolvedConfig = resolveConfig(this.config);
    }
    if (changed.has('config') || changed.has('_currentFloorIndex')) {
      this._floorConfig = this._resolvedConfig
        ? getFloorConfig(this._resolvedConfig, this._currentFloorIndex)
        : null;
    }
    if (this._viewMode === '3D' && !this._view3DReady && !this._view3DLoading) {
      this._loadView3D();
    }
  }

  async _loadView3D() {
    this._view3DLoading = true;
    await import('./components/floorplan-view-3d');
    this._view3DReady = true;
    this._view3DLoading = false;
  }

  render() {
    const startObj = this.hass && this.hass.states ? this.hass.states : {};

    if (!this.config) return html`<div class="card"><p style="padding:16px;opacity:0.6">${t('card.error.noConfig')}</p></div>`;
    const cfg = this._resolvedConfig;
    const floorConfig = this._floorConfig;

    return html`
      <div class="card">
        <div class="header">
          <div style="display: flex; gap: 8px; align-items: center;">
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
                      @click="${() => this._showAllFloors = !this._showAllFloors}"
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
              <button
                class="${this._viewMode === "3D" ? "active" : ""}"
                @click="${() => (this._viewMode = "3D")}"
              >
                3D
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
                           ${f}
                         </label>
                       `
         )}
                   `
         : html`
                     <label class="filter-label">${t('card.label.sensor')}</label>
                     <select
                       class="heatmap-select"
                       .value="${this._heatmapSensorType}"
                       @change="${(e) =>
             (this._heatmapSensorType = e.target.value)}"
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
                .entities="${startObj}"
                .viewSubMode="${this._viewSubMode}"
                .deviceFilters="${this._deviceFilters}"
                .heatmapSensorType="${this._heatmapSensorType}"
                .selectedRoomId="${this._selectedRoom?.id}"
                .allFloors="${cfg.floors || []}"
                .showAllFloors="${this._showAllFloors}"
                .activeFloorIndex="${this._currentFloorIndex}"
                @room-select="${this._handleRoomSelect}"
              ></floorplan-view-3d>`
          : html`<div style="display:flex;align-items:center;justify-content:center;height:100%;opacity:0.5">${t('card.loading3d')}</div>`)
        : html`<floorplan-view-2d
                .config="${floorConfig}"
                .entities="${startObj}"
                .viewSubMode="${this._viewSubMode}"
                .deviceFilters="${this._deviceFilters}"
                .heatmapSensorType="${this._heatmapSensorType}"
                .selectedRoomId="${this._selectedRoom?.id}"
                .editorSelection="${this.selection}"
                @room-select="${this._handleRoomSelect}"
                @floorplan-select="${this._handleFloorplanSelect}"
              ></floorplan-view-2d>`}
        </div>

        <div class="details ${this._selectedRoom ? "open" : ""}">
          <div class="details-header">
            <h3>${this._selectedRoom?.name}</h3>
            <button
              class="close-btn"
              @click="${() => (this._selectedRoom = null)}"
            >
              ${icons.close}
            </button>
          </div>

          ${this._selectedRoom
        ? html`
                <div>
                  ${floorConfig.entities
            .filter((e) => e.room === this._selectedRoom.id)
            .map((e) => {
              const stateObj = startObj[e.entity_id];
              const isActive = stateObj && stateObj.state !== "off" && stateObj.state !== "unavailable";
              return html`
                        <div class="entity-row"
                          @click="${() => this._openMoreInfo(e.entity_id)}"
                          style="cursor: pointer;"
                        >
                          <span>
                            <span
                              class="icon"
                              style="color:${isActive ? "#fbbf24" : (stateObj?.state === "unavailable" ? "#3a3a3a" : "#aaa")}"
                            >
                              ${getIcon(e.entity_id, isActive)}
                            </span>
                            ${stateObj?.attributes?.friendly_name ||
                e.entity_id}
                          </span>
                          <span style="display:flex;align-items:center;gap:8px;">
                            <strong
                              >${stateObj ? stateObj.state : t('common.na')}
                              ${stateObj?.attributes?.unit_of_measurement ||
                ""}</strong
                            >
                            ${this._isToggleable(e)
                  ? html`<button
                                  class="toggle-btn"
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
                  ${floorConfig.entities.filter(
              (e) => e.room === this._selectedRoom?.id
            ).length === 0
            ? html`<div style="opacity:0.7; font-style:italic">
                        ${t('card.noDevices')}
                      </div>`
            : ""}
                </div>
              `
        : ""}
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

  _selectFloor(index) {
    this._currentFloorIndex = index;
    this._selectedRoom = null;
  }

  /** Open HA native more-info dialog for an entity */
  _openMoreInfo(entityId) {
    const event = new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }

  /** Check if entity supports toggle (lights, switches, covers) */
  _isToggleable(entity) {
    const domain = entity.entity_id?.split(".")[0];
    return ["light", "switch", "cover", "fan", "input_boolean"].includes(domain);
  }

  /** Toggle a light/switch/cover via hass.callService */
  _toggleEntity(entity) {
    if (!this.hass) return;
    const domain = entity.entity_id?.split(".")[0];
    if (!domain) return;
    const service = "toggle";
    this.hass.callService(domain, service, {
      entity_id: entity.entity_id,
    });
  }

}

customElements.define("floorplan-card", FloorplanCard);

// Register card in HA card picker
window.customCards = window.customCards || [];
window.customCards.push({
  type: "floorplan-card",
  name: t('card.name'),
  description: t('card.description'),
  preview: true,
});

// --- Dev Mode Preview ---
if (import.meta.env.DEV) {
  const root = document.getElementById("root"); // Vite's default index.html has #root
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
