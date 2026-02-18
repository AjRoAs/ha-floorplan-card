import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { autoSave } from '../utils/auto-save.js';

export class EditorToolbar extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      background: #252525;
      border-bottom: 1px solid #333;
      user-select: none;
    }

    /* ── Top bar: title + quick actions ── */
    .top-bar {
      display: flex;
      align-items: center;
      height: 32px;
      padding: 0 12px;
      background: #1e1e1e;
      border-bottom: 1px solid #2a2a2a;
      gap: 2px;
    }
    .app-title {
      font-size: 12px;
      font-weight: 600;
      color: #ccc;
      margin-right: 12px;
      letter-spacing: 0.3px;
    }
    .quick-btn {
      background: none;
      border: none;
      color: #999;
      padding: 4px 8px;
      cursor: pointer;
      border-radius: 3px;
      font-size: 13px;
      line-height: 1;
    }
    .quick-btn:hover { background: rgba(255,255,255,0.08); color: #ddd; }
    .quick-btn:disabled { opacity: 0.3; cursor: default; }
    .quick-btn:disabled:hover { background: none; color: #999; }
    .top-spacer { flex: 1; }

    /* ── Tab strip ── */
    .tab-strip {
      display: flex;
      align-items: flex-end;
      padding: 0 8px;
      background: #222;
      border-bottom: 1px solid #333;
      gap: 0;
    }
    .tab {
      padding: 6px 18px 5px;
      font-size: 12px;
      color: #888;
      cursor: pointer;
      border: 1px solid transparent;
      border-bottom: none;
      border-radius: 4px 4px 0 0;
      transition: all 0.15s;
      background: none;
      position: relative;
      top: 1px;
    }
    .tab:hover { color: #ccc; background: rgba(255,255,255,0.04); }
    .tab.active {
      color: #fff;
      background: #252525;
      border-color: #333;
    }

    /* ── Ribbon body ── */
    .ribbon {
      display: flex;
      align-items: stretch;
      height: 72px;
      padding: 0 8px;
      gap: 0;
    }

    /* ── Ribbon group ── */
    .group {
      display: flex;
      flex-direction: column;
      border-right: 1px solid #333;
      padding: 0 10px;
    }
    .group:last-child { border-right: none; }
    .group-content {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px 0;
    }
    .group-label {
      font-size: 10px;
      color: #555;
      text-align: center;
      padding: 2px 0 3px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      line-height: 1;
    }

    /* ── Tool buttons (large, icon + label) ── */
    .tool-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      background: none;
      border: 1px solid transparent;
      color: #bbb;
      padding: 4px 10px;
      cursor: pointer;
      border-radius: 4px;
      min-width: 48px;
      transition: all 0.15s;
    }
    .tool-btn:hover { background: rgba(255,255,255,0.06); border-color: #444; }
    .tool-btn.active { background: #0d47a1; border-color: #1565c0; color: white; }
    .tool-icon { font-size: 20px; line-height: 1; }
    .tool-label { font-size: 10px; line-height: 1; }
    .tool-shortcut { font-size: 9px; color: #666; line-height: 1; }
    .tool-btn.active .tool-shortcut { color: rgba(255,255,255,0.6); }

    /* ── Small ribbon buttons ── */
    .ribbon-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      background: none;
      border: 1px solid transparent;
      color: #bbb;
      padding: 4px 8px;
      cursor: pointer;
      border-radius: 4px;
      min-width: 40px;
      transition: all 0.15s;
    }
    .ribbon-btn:hover { background: rgba(255,255,255,0.06); border-color: #444; }
    .ribbon-btn.on { background: #0d9488; border-color: #14b8a6; color: white; }
    .ribbon-btn:disabled { opacity: 0.3; cursor: default; }
    .ribbon-btn:disabled:hover { background: none; border-color: transparent; }
    .ribbon-icon { font-size: 16px; line-height: 1; }
    .ribbon-label { font-size: 10px; line-height: 1; }

    /* ── Select / dropdown ── */
    .ribbon-select {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
    }
    .ribbon-select select {
      background: #333;
      border: 1px solid #444;
      color: #ccc;
      padding: 4px 6px;
      border-radius: 3px;
      font-size: 11px;
      cursor: pointer;
      min-width: 70px;
    }
    .ribbon-select select:focus { border-color: #1565c0; outline: none; }
    .ribbon-select .ribbon-label { color: #666; }

    /* ── Inline number input ── */
    .ribbon-input {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
    }
    .ribbon-input input {
      background: #333;
      border: 1px solid #444;
      color: #ccc;
      padding: 4px 6px;
      border-radius: 3px;
      font-size: 11px;
      width: 52px;
      text-align: center;
    }
    .ribbon-input input:focus { border-color: #1565c0; outline: none; }
    .ribbon-input .ribbon-label { color: #666; font-size: 10px; }

    /* ── File action buttons ── */
    .file-btn {
      background: none;
      border: none;
      color: #999;
      padding: 4px 10px;
      cursor: pointer;
      border-radius: 3px;
      font-size: 11px;
      white-space: nowrap;
    }
    .file-btn:hover { background: rgba(255,255,255,0.08); color: #ddd; }

    /* ── Info text ── */
    .info-text {
      font-size: 11px;
      color: #666;
      padding: 0 8px;
      display: flex;
      align-items: center;
    }

    /* ── Opacity slider ── */
    .ribbon-slider {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
    }
    .ribbon-slider input[type="range"] {
      width: 80px;
      height: 4px;
      accent-color: #4A90D9;
      cursor: pointer;
    }
    .ribbon-slider .slider-value {
      font-size: 10px;
      color: #888;
      font-variant-numeric: tabular-nums;
    }
    .ribbon-slider .ribbon-label { color: #666; font-size: 10px; }
  `;

  static properties = {
    activeTab: { state: true },
    activeTool: { state: true },
    undoCount: { state: true },
    redoCount: { state: true },
    gridVisible: { state: true },
    gridSnap: { state: true },
    angleSnap: { state: true },
    gridSize: { state: true },
    editPoints: { state: true },
    roomCount: { state: true },
    doorCount: { state: true },
    windowCount: { state: true },
    entityCount: { state: true },
    bgHasImage: { state: true },
    bgVisible: { state: true },
    bgOpacity: { state: true },
    bgLocked: { state: true },
    floorCount: { state: true },
    currentFloorIndex: { state: true },
    currentFloorName: { state: true }
  };

  constructor() {
    super();
    this.activeTab = 'piso';
    const ui = store.getState().ui;
    this._syncUI(ui);
    this._syncConfig(store.getState().config);
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'ui') this._syncUI(store.getState().ui);
      if (e.detail.type === 'config') this._syncConfig(store.getState().config);
    });
  }

  _syncUI(ui) {
    this.activeTool = ui.activeTool;
    this.undoCount = ui.undoCount || 0;
    this.redoCount = ui.redoCount || 0;
    this.gridVisible = ui.grid?.visible ?? true;
    this.gridSnap = ui.grid?.snap ?? true;
    this.angleSnap = ui.angleSnap ?? 15;
    this.gridSize = ui.grid?.size ?? 10;
    this.editPoints = ui.editPoints ?? false;
    this.currentFloorIndex = ui.currentFloorIndex ?? 0;
    const bg = ui.backgroundImage || {};
    this.bgHasImage = !!bg.url;
    this.bgVisible = bg.visible ?? true;
    this.bgOpacity = bg.opacity ?? 0.3;
    this.bgLocked = bg.locked ?? true;
    const sel = ui.selection;
    if (sel) {
      if (sel.type === 'room' || sel.type === 'door' || sel.type === 'window') {
        this.activeTab = 'habitacion';
      } else if (sel.type === 'entity') {
        this.activeTab = 'entidades';
      }
    }
  }

  _syncConfig(config) {
    this.roomCount = config.rooms?.length || 0;
    this.doorCount = config.doors?.length || 0;
    this.windowCount = config.windows?.length || 0;
    this.entityCount = config.entities?.length || 0;
    this.floorCount = config.floors?.length || 0;
    const idx = this.currentFloorIndex ?? 0;
    const floor = config.floors?.[idx];
    this.currentFloorName = floor?.name || 'Planta única';
  }

  render() {
    return html`
      <!-- Quick Access Bar -->
      <div class="top-bar">
        <span class="app-title">Floorplan Editor</span>
        <button class="quick-btn" ?disabled="${!this.undoCount}" @click="${() => store.undo()}" title="Undo (Ctrl+Z)">↩</button>
        <button class="quick-btn" ?disabled="${!this.redoCount}" @click="${() => store.redo()}" title="Redo (Ctrl+Shift+Z)">↪</button>
        <div class="top-spacer"></div>
        <button class="quick-btn" @click="${this._importYaml}" title="Import YAML">Import</button>
        <button class="quick-btn" @click="${this._exportYaml}" title="Export YAML">Export</button>
        <button class="quick-btn" @click="${this._clearState}" title="New project">New</button>
      </div>

      <!-- Tab strip -->
      <div class="tab-strip">
        ${['piso', 'habitacion', 'entidades'].map(tab => html`
          <div class="tab ${this.activeTab === tab ? 'active' : ''}"
               @click="${() => this.activeTab = tab}">
            ${{ piso: 'Piso', habitacion: 'Habitación', entidades: 'Entidades' }[tab]}
          </div>
        `)}
      </div>

      <!-- Ribbon content per tab -->
      <div class="ribbon">
        ${this.activeTab === 'piso' ? this._renderPiso() : ''}
        ${this.activeTab === 'habitacion' ? this._renderHabitacion() : ''}
        ${this.activeTab === 'entidades' ? this._renderEntidades() : ''}
      </div>
    `;
  }

  /* ═══════════════════════════════════════════
   *  Tab: PISO — Grid, snap, file, history
   * ═══════════════════════════════════════════ */
  _renderPiso() {
    return html`
      <!-- Select tool (always available) -->
      <div class="group">
        <div class="group-content">
          <button class="tool-btn ${this.activeTool === 'select' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('select')}" title="Select (1)">
            <span class="tool-icon">⊹</span>
            <span class="tool-label">Select</span>
            <span class="tool-shortcut">1</span>
          </button>
        </div>
        <div class="group-label">Cursor</div>
      </div>

      <!-- Floor Selector -->
      <div class="group">
        <div class="group-content">
          ${this.floorCount > 1 ? html`
            <div class="ribbon-select">
              <select .value="${this.currentFloorIndex}"
                      @change="${e => store.setCurrentFloor(parseInt(e.target.value))}">
                ${store.getState().config.floors.map((f, i) => html`
                  <option value="${i}">${f.name || `Piso ${i}`}</option>
                `)}
              </select>
              <span class="ribbon-label">Piso</span>
            </div>
          ` : html`
            <span class="info-text">${this.currentFloorName}</span>
          `}
          <button class="ribbon-btn" @click="${() => store.addFloor()}" title="Add new floor">
            <span class="ribbon-icon">+</span>
            <span class="ribbon-label">Piso</span>
          </button>
          ${this.floorCount > 1 ? html`
            <button class="ribbon-btn" @click="${() => store.duplicateFloor(this.currentFloorIndex)}" title="Duplicate current floor">
              <span class="ribbon-icon">⧉</span>
              <span class="ribbon-label">Duplicar</span>
            </button>
            <button class="ribbon-btn" @click="${this._confirmRemoveFloor}" title="Remove current floor">
              <span class="ribbon-icon" style="color:#ef4444">✕</span>
              <span class="ribbon-label">Eliminar</span>
            </button>
          ` : ''}
        </div>
        <div class="group-label">Pisos${this.floorCount > 1 ? ` (${this.floorCount})` : ''}</div>
      </div>

      <!-- Grid & Snap -->
      <div class="group">
        <div class="group-content">
          <button class="ribbon-btn ${this.gridVisible ? 'on' : ''}"
                  @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, visible: !this.gridVisible } })}"
                  title="Toggle grid (G)">
            <span class="ribbon-icon">⊞</span>
            <span class="ribbon-label">Grid</span>
          </button>
          <button class="ribbon-btn ${this.gridSnap ? 'on' : ''}"
                  @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, snap: !this.gridSnap } })}"
                  title="Toggle snap (S)">
            <span class="ribbon-icon">⊡</span>
            <span class="ribbon-label">Snap</span>
          </button>
          <div class="ribbon-input">
            <input type="number" min="5" max="100" step="5"
                   .value="${this.gridSize}"
                   @change="${e => {
        const v = parseInt(e.target.value) || 10;
        store.setUI({ grid: { ...store.getState().ui.grid, size: v } });
      }}"
                   title="Grid size (cm)" />
            <span class="ribbon-label">Size (cm)</span>
          </div>
          <div class="ribbon-select">
            <select .value="${this.angleSnap}"
                    @change="${e => store.setUI({ angleSnap: parseInt(e.target.value) || 0 })}"
                    title="Angle constraint">
              <option value="0">Free</option>
              <option value="15">15°</option>
              <option value="45">45°</option>
              <option value="90">90°</option>
            </select>
            <span class="ribbon-label">Angle</span>
          </div>
        </div>
        <div class="group-label">Grid & Snap</div>
      </div>

      <!-- History -->
      <div class="group">
        <div class="group-content">
          <button class="ribbon-btn" ?disabled="${!this.undoCount}" @click="${() => store.undo()}" title="Undo (Ctrl+Z)">
            <span class="ribbon-icon">↩</span>
            <span class="ribbon-label">Undo</span>
          </button>
          <button class="ribbon-btn" ?disabled="${!this.redoCount}" @click="${() => store.redo()}" title="Redo (Ctrl+Shift+Z)">
            <span class="ribbon-icon">↪</span>
            <span class="ribbon-label">Redo</span>
          </button>
        </div>
        <div class="group-label">History</div>
      </div>

      <!-- File -->
      <div class="group">
        <div class="group-content" style="flex-direction:column; align-items:flex-start; justify-content:center; gap:2px;">
          <button class="file-btn" @click="${this._importYaml}" title="Import YAML file">Import YAML...</button>
          <button class="file-btn" @click="${this._clearState}" title="Clear canvas">New Project</button>
        </div>
        <div class="group-label">File</div>
      </div>

      <!-- Background Image -->
      <div class="group">
        <div class="group-content">
          <button class="ribbon-btn" @click="${this._importBackgroundImage}" title="Import reference image">
            <span class="ribbon-icon">🖼</span>
            <span class="ribbon-label">Image</span>
          </button>
          ${this.bgHasImage ? html`
            <button class="ribbon-btn ${this.bgVisible ? 'on' : ''}"
                    @click="${() => store.setBackgroundImage({ visible: !this.bgVisible })}"
                    title="Toggle background visibility">
              <span class="ribbon-icon">${this.bgVisible ? '👁' : '⊘'}</span>
              <span class="ribbon-label">${this.bgVisible ? 'Visible' : 'Hidden'}</span>
            </button>
            <button class="ribbon-btn ${!this.bgLocked ? 'on' : ''}"
                    @click="${() => store.setBackgroundImage({ locked: !this.bgLocked })}"
                    title="${this.bgLocked ? 'Unlock to move/resize' : 'Lock position'}">
              <span class="ribbon-icon">${this.bgLocked ? '🔒' : '🔓'}</span>
              <span class="ribbon-label">${this.bgLocked ? 'Locked' : 'Unlocked'}</span>
            </button>
            <div class="ribbon-slider">
              <input type="range" min="0" max="100" step="5"
                     .value="${Math.round(this.bgOpacity * 100)}"
                     @input="${e => store.setBackgroundImage({ opacity: parseInt(e.target.value) / 100 })}"
                     title="Background opacity" />
              <span class="slider-value">${Math.round(this.bgOpacity * 100)}%</span>
              <span class="ribbon-label">Opacity</span>
            </div>
            <button class="ribbon-btn" @click="${this._clearBackgroundImage}" title="Remove background image">
              <span class="ribbon-icon" style="color:#ef4444">✕</span>
              <span class="ribbon-label">Clear</span>
            </button>
          ` : ''}
        </div>
        <div class="group-label">Background</div>
      </div>

      <!-- Stats -->
      <div class="group">
        <div class="group-content">
          <span class="info-text">${this.roomCount} rooms &middot; ${this.doorCount} doors &middot; ${this.windowCount} windows &middot; ${this.entityCount} entities</span>
        </div>
        <div class="group-label">Info</div>
      </div>
    `;
  }

  /* ═══════════════════════════════════════════
   *  Tab: HABITACIÓN — Room, Door, Window tools
   * ═══════════════════════════════════════════ */
  _renderHabitacion() {
    return html`
      <!-- Draw tools -->
      <div class="group">
        <div class="group-content">
          <button class="tool-btn ${this.activeTool === 'select' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('select')}" title="Select (1)">
            <span class="tool-icon">⊹</span>
            <span class="tool-label">Select</span>
            <span class="tool-shortcut">1</span>
          </button>
          <button class="tool-btn ${this.activeTool === 'room' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('room')}" title="Draw Room (2)">
            <span class="tool-icon">⬡</span>
            <span class="tool-label">Room</span>
            <span class="tool-shortcut">2</span>
          </button>
        </div>
        <div class="group-label">Habitación</div>
      </div>

      <!-- Edit Points -->
      <div class="group">
        <div class="group-content">
          <button class="tool-btn ${this.editPoints ? 'active' : ''}"
                  @click="${this._toggleEditPoints}"
                  title="Edit vertices & walls by dragging">
            <span class="tool-icon">◇</span>
            <span class="tool-label">${this.editPoints ? 'Editando' : 'Editar'}</span>
            <span class="tool-shortcut">Puntos</span>
          </button>
          ${this.editPoints ? html`
            <button class="tool-btn" @click="${this._exitEditPoints}" title="Exit edit mode (Esc)">
              <span class="tool-icon" style="color:#ef4444">✕</span>
              <span class="tool-label">Salir</span>
            </button>
          ` : ''}
        </div>
        <div class="group-label">Edición</div>
      </div>

      <!-- Openings -->
      <div class="group">
        <div class="group-content">
          <button class="tool-btn ${this.activeTool === 'door' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('door')}" title="Place Door (3)">
            <span class="tool-icon">🚪</span>
            <span class="tool-label">Door</span>
            <span class="tool-shortcut">3</span>
          </button>
          <button class="tool-btn ${this.activeTool === 'window' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('window')}" title="Place Window (4)">
            <span class="tool-icon">▢</span>
            <span class="tool-label">Window</span>
            <span class="tool-shortcut">4</span>
          </button>
        </div>
        <div class="group-label">Aberturas</div>
      </div>

      <!-- Snap settings (contextual) -->
      <div class="group">
        <div class="group-content">
          <button class="ribbon-btn ${this.gridSnap ? 'on' : ''}"
                  @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, snap: !this.gridSnap } })}"
                  title="Toggle snap (S)">
            <span class="ribbon-icon">⊡</span>
            <span class="ribbon-label">Snap</span>
          </button>
          <div class="ribbon-select">
            <select .value="${this.angleSnap}"
                    @change="${e => store.setUI({ angleSnap: parseInt(e.target.value) || 0 })}"
                    title="Angle constraint for walls">
              <option value="0">Free</option>
              <option value="15">15°</option>
              <option value="45">45°</option>
              <option value="90">90°</option>
            </select>
            <span class="ribbon-label">Angle</span>
          </div>
        </div>
        <div class="group-label">Ajustes</div>
      </div>

      <!-- Counts -->
      <div class="group">
        <div class="group-content">
          <span class="info-text">${this.roomCount} rooms &middot; ${this.doorCount} doors &middot; ${this.windowCount} windows</span>
        </div>
        <div class="group-label">Info</div>
      </div>
    `;
  }

  /* ═══════════════════════════════════════════
   *  Tab: ENTIDADES — Entity tool + types
   * ═══════════════════════════════════════════ */
  _renderEntidades() {
    return html`
      <!-- Entity tool -->
      <div class="group">
        <div class="group-content">
          <button class="tool-btn ${this.activeTool === 'select' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('select')}" title="Select (1)">
            <span class="tool-icon">⊹</span>
            <span class="tool-label">Select</span>
            <span class="tool-shortcut">1</span>
          </button>
          <button class="tool-btn ${this.activeTool === 'entity' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('entity')}" title="Place Entity (5)">
            <span class="tool-icon">◉</span>
            <span class="tool-label">Entity</span>
            <span class="tool-shortcut">5</span>
          </button>
        </div>
        <div class="group-label">Colocar</div>
      </div>

      <!-- Quick entity types (informational legend) -->
      <div class="group">
        <div class="group-content" style="gap:8px;">
          <span class="info-text" style="color:#fbbf24;">● Light</span>
          <span class="info-text" style="color:#60a5fa;">● Sensor</span>
          <span class="info-text" style="color:#a78bfa;">● Camera</span>
          <span class="info-text" style="color:#34d399;">● Switch</span>
          <span class="info-text" style="color:#9ca3af;">● Other</span>
        </div>
        <div class="group-label">Tipos</div>
      </div>

      <!-- Counts -->
      <div class="group">
        <div class="group-content">
          <span class="info-text">${this.entityCount} entities in ${this.roomCount} rooms</span>
        </div>
        <div class="group-label">Info</div>
      </div>
    `;
  }

  /* ── Edit points ── */
  _toggleEditPoints() {
    const on = !this.editPoints;
    store.setUI({ editPoints: on, subSelection: on ? store.getState().ui.subSelection : null });
  }

  _exitEditPoints() {
    store.setUI({ editPoints: false, subSelection: null, selection: null });
  }

  _confirmRemoveFloor() {
    const floors = store.getState().config.floors;
    const name = floors[this.currentFloorIndex]?.name || `Piso ${this.currentFloorIndex}`;
    if (!confirm(`¿Eliminar "${name}"? Los rooms y entidades de este piso se perderán.`)) return;
    store.removeFloor(this.currentFloorIndex);
  }

  /* ── Actions ── */
  _clearState() {
    if (!confirm('Clear the canvas and start a new project?')) return;
    autoSave.clear();
    store.setConfig({ title: '', north_offset: 0, levels: 1, floors: [], rooms: [], doors: [], windows: [], entities: [] });
    store.setUI({ selection: null, currentFloorIndex: 0 });
  }

  _importBackgroundImage() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/svg+xml,image/webp';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      this.dispatchEvent(new CustomEvent('load-background-image', {
        detail: { url },
        bubbles: true,
        composed: true
      }));
    };
    input.click();
  }

  _clearBackgroundImage() {
    this.dispatchEvent(new CustomEvent('clear-background-image', {
      bubbles: true,
      composed: true
    }));
  }

  async _exportYaml() {
    const { configToYaml } = await import('../utils/yaml-serializer.js');
    store.getFloors(); // sync working set → floors[] before serializing
    const text = configToYaml(store.getState().config);
    const blob = new Blob([text], { type: 'text/yaml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'floorplan-config.yaml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  _importYaml() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.yaml,.yml,.txt';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const { yamlToConfig } = await import('../utils/yaml-parser.js');
        const result = yamlToConfig(text);
        if (result.config) {
          const c = result.config;
          const summary = [
            `${c.rooms?.length || 0} rooms`,
            `${c.doors?.length || 0} doors`,
            `${c.windows?.length || 0} windows`,
            `${c.entities?.length || 0} entities`
          ].join(', ');
          const warnings = result.errors?.length
            ? `\n\nWarnings (${result.errors.length}):\n• ${result.errors.join('\n• ')}`
            : '';
          if (confirm(`Import "${file.name}"?\n\n${summary}${warnings}`)) {
            store.setConfig(c);
            store.setUI({ selection: null });
          }
        } else {
          alert('Could not parse YAML:\n' + (result.errors?.join('\n') || 'Unknown error'));
        }
      } catch (err) {
        console.error('Import error:', err);
        alert('Error importing file: ' + err.message);
      }
    };
    input.click();
  }
}
customElements.define('editor-toolbar', EditorToolbar);
