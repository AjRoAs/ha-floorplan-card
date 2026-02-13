import { LitElement, css, html } from "lit";
import "./components/floorplan-view-2d";
import "./components/floorplan-view-3d";
import { MOCK_CONFIG, MOCK_HASS } from "./mockData";
import { icons } from "./utils/icons";
import { resolveConfig, getFloorConfig } from "./utils/configResolver";

export class FloorplanCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    _viewMode: { state: true },
    _layer: { state: true },
    _selectedRoom: { state: true },
    _currentFloorIndex: { state: true },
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
  `;

  constructor() {
    super();
    this._viewMode = "3D";
    this._layer = "lights";
    this._selectedRoom = null;
    this._currentFloorIndex = 0;
    this.hass = MOCK_HASS;
    this.config = MOCK_CONFIG;
  }

  // Define setConfig for HA
  setConfig(config) {
    this.config = config;
  }

  render() {
    const startObj = this.hass && this.hass.states ? this.hass.states : {};

    const cfg = resolveConfig(this.config || MOCK_CONFIG);
    const floorConfig = getFloorConfig(cfg, this._currentFloorIndex);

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
          <div class="btn-group">
            ${["lights", "climate", "camera"].map(
              (l) => html`
                <button
                  class="${this._layer === l ? "active" : ""}"
                  @click="${() => (this._layer = l)}"
                  style="text-transform: capitalize"
                >
                  ${l}
                </button>
              `
            )}
            </div>
          </div>
        </div>

        <div class="content">
          ${this._viewMode === "3D"
            ? html`<floorplan-view-3d
                .config="${floorConfig}"
                .entities="${startObj}"
                .layer="${this._layer}"
                .selectedRoomId="${this._selectedRoom?.id}"
                @room-select="${this._handleRoomSelect}"
              ></floorplan-view-3d>`
            : html`<floorplan-view-2d
                .config="${floorConfig}"
                .entities="${startObj}"
                .layer="${this._layer}"
                .selectedRoomId="${this._selectedRoom?.id}"
                @room-select="${this._handleRoomSelect}"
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
                      return html`
                        <div class="entity-row">
                          <span>
                            <!-- Simple Icon Render -->
                            <span
                              class="icon"
                              style="color:${stateObj &&
                              stateObj.state !== "off"
                                ? "#fbbf24"
                                : "#aaa"}"
                            >
                              ${this._getIconForEntity(e.entity_id)}
                            </span>
                            ${stateObj?.attributes?.friendly_name ||
                            e.entity_id}
                          </span>
                          <strong
                            >${stateObj ? stateObj.state : "N/A"}
                            ${stateObj?.attributes?.unit_of_measurement ||
                            ""}</strong
                          >
                        </div>
                      `;
                    })}
                  ${floorConfig.entities.filter(
                    (e) => e.room === this._selectedRoom?.id
                  ).length === 0
                    ? html`<div style="opacity:0.7; font-style:italic">
                        No devices configured.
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
    this.requestUpdate();
  }

  _selectFloor(index) {
    this._currentFloorIndex = index;
    this._selectedRoom = null;
    this.requestUpdate();
  }

  _getIconForEntity(id) {
    if (id?.includes("light")) return icons.lightbulb;
    if (id?.includes("temp") || id?.includes("climate"))
      return icons.thermometer;
    if (id?.includes("cam")) return icons.video;
    return icons.default;
  }
}

customElements.define("floorplan-card", FloorplanCard);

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
