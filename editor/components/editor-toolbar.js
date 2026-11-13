import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { autoSave } from '../utils/auto-save.js';
import { t } from '../../src/i18n/index.js';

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

    /* ── Right-side tab dot (yaml sync status) ── */
    .tab-dot {
      display: inline-block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      margin-right: 5px;
      vertical-align: middle;
    }
    .tab-dot.ok { background: #22c55e; }
    .tab-dot.editing { background: #eab308; }
    .tab-dot.warnings { background: #eab308; }
    .tab-dot.error { background: #ef4444; }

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

    /* Import modal (Replace / Merge) */
    .import-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.6);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
    }
    .import-modal {
      background: #252525;
      border: 1px solid #444;
      border-radius: 8px;
      padding: 20px;
      min-width: 360px;
      max-width: 90vw;
      box-shadow: 0 8px 32px rgba(0,0,0,0.5);
    }
    .import-title { font-size: 14px; font-weight: 600; color: #fff; margin-bottom: 10px; }
    .import-summary { font-size: 12px; color: #aaa; margin-bottom: 8px; }
    .import-warnings { font-size: 11px; color: #f59e0b; margin-bottom: 12px; white-space: pre-wrap; }
    .import-actions { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
    .import-btn {
      padding: 8px 16px;
      border: none;
      border-radius: 4px;
      font-size: 12px;
      cursor: pointer;
    }
    .import-btn.replace { background: #3b82f6; color: #fff; }
    .import-btn.replace:hover { background: #2563eb; }
    .import-btn.merge { background: #22c55e; color: #fff; }
    .import-btn.merge:hover { background: #16a34a; }
    .import-btn.cancel { background: #444; color: #ddd; }
    .import-btn.cancel:hover { background: #555; }
    .calibrate-input {
      width: 120px;
      padding: 8px 12px;
      margin: 12px 0;
      background: #333;
      border: 1px solid #444;
      border-radius: 4px;
      color: #eee;
      font-size: 14px;
    }

    /* ── Ribbon body ── */
    .ribbon {
      display: flex;
      align-items: stretch;
      height: 72px;
      padding: 0 8px;
      gap: 0;
      overflow-x: auto;
      overflow-y: hidden;
    }

    /* ── Ribbon group ── */
    .group {
      display: flex;
      flex-direction: column;
      border-right: 1px solid #333;
      padding: 0 10px;
      flex: none;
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
      white-space: nowrap;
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
    sidebarTab: { state: true },
    yamlSyncStatus: { state: true },
    activeTool: { state: true },
    selection: { state: true },
    multiSelection: { state: true },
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
    currentFloorName: { state: true },
    importPending: { state: true },
    calibrationMode: { state: true },
    calibrationPoints: { state: true }
  };

  constructor() {
    super();
    this.activeTab = 'piso';
    this.sidebarTab = 'properties';
    this.yamlSyncStatus = null;
    const ui = store.getState().ui;
    this._syncUI(ui);
    this._syncConfig(store.getState().config);
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'ui') this._syncUI(store.getState().ui);
      if (e.detail.type === 'config') this._syncConfig(store.getState().config);
    });
    // Track YAML sync status for the tab dot
    this._onYamlSyncStatus = (e) => { this.yamlSyncStatus = e.detail?.status ?? null; };
    document.addEventListener('yaml-sync-status', this._onYamlSyncStatus);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('yaml-sync-status', this._onYamlSyncStatus);
  }

  _syncUI(ui) {
    this.activeTool = ui.activeTool;
    this.sidebarTab = ui.sidebarTab || 'properties';
    this.undoCount = ui.undoCount || 0;
    this.redoCount = ui.redoCount || 0;
    this.gridVisible = ui.grid?.visible ?? true;
    this.gridSnap = ui.grid?.snap ?? true;
    this.angleSnap = ui.angleSnap ?? 15;
    this.gridSize = ui.grid?.size ?? 10;
    this.editPoints = ui.editPoints ?? false;
    this.selection = ui.selection ?? null;
    this.multiSelection = ui.multiSelection || [];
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
      } else if (sel.type === 'entity' || sel.type === 'aesthetic') {
        this.activeTab = 'entidades';
      }
    }
    this.importPending = ui.importPending ?? null;
    this.calibrationMode = ui.calibrationMode ?? false;
    this.calibrationPoints = ui.calibrationPoints ?? [];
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
    const pending = this.importPending;
    const hasSelection = !!this.selection || (this.multiSelection?.length ?? 0) > 0;
    // YAML/Preview replace the canvas, so the canvas-editing ribbon doesn't apply there.
    const isPanel = this.sidebarTab === 'yaml' || this.sidebarTab === 'preview';
    return html`
      ${pending ? html`
      <div class="import-overlay" @click="${this._cancelImport}">
        <div class="import-modal" @click="${(e) => e.stopPropagation()}">
          <div class="import-title">${t('editor.import.title', { filename: pending.file })}</div>
          <div class="import-summary">${pending.summary}</div>
          ${pending.warnings ? html`<div class="import-warnings">${pending.warnings}</div>` : ''}
          <div class="import-actions">
            <button class="import-btn replace" @click="${() => this._applyImportReplace()}">${t('editor.import.replace')}</button>
            <button class="import-btn merge" @click="${() => this._applyImportMerge()}">${t('editor.import.merge')}</button>
            <button class="import-btn cancel" @click="${this._cancelImport}">${t('editor.import.cancel')}</button>
          </div>
        </div>
      </div>
      ` : ''}
      ${this.calibrationPoints?.length === 2 ? html`
      <div class="import-overlay" @click="${this._cancelCalibration}">
        <div class="import-modal" @click="${(e) => e.stopPropagation()}">
          <div class="import-title">${t('editor.calibrate.title')}</div>
          <div class="import-summary">${t('editor.calibrate.prompt')}</div>
          <input type="number" min="0.1" step="0.1" id="calibrate-cm" placeholder="350" class="calibrate-input" />
          <div class="import-actions">
            <button class="import-btn merge" @click="${() => this._applyCalibration()}">${t('editor.calibrate.apply')}</button>
            <button class="import-btn cancel" @click="${this._cancelCalibration}">${t('editor.calibrate.cancel')}</button>
          </div>
        </div>
      </div>
      ` : ''}
      <!-- Quick Access Bar -->
      <div class="top-bar">
        <span class="app-title">${t('editor.title')}</span>
        <button class="quick-btn" ?disabled="${!this.undoCount}" @click="${() => store.undo()}" title="${t('editor.toolbar.undoTip')}">↩</button>
        <button class="quick-btn" ?disabled="${!this.redoCount}" @click="${() => store.redo()}" title="${t('editor.toolbar.redoTip')}">↪</button>
        <button class="quick-btn" ?disabled="${!hasSelection}" @click="${this._duplicateSelection}" title="${t('editor.multi.duplicateTip')}">⧉</button>
        <button class="quick-btn" ?disabled="${!hasSelection}" @click="${this._deleteSelection}" title="${t('editor.multi.deleteTip')}">🗑</button>
        <div class="top-spacer"></div>
        <button class="quick-btn" @click="${this._importYaml}" title="${t('editor.toolbar.importTip')}">${t('editor.toolbar.import')}</button>
        <button class="quick-btn" @click="${this._exportYaml}" title="${t('editor.toolbar.exportTip')}">${t('editor.toolbar.export')}</button>
        <button class="quick-btn" @click="${this._exportPng}" title="${t('editor.toolbar.exportPngTip')}">🖼</button>
        <button class="quick-btn" @click="${this._clearState}" title="${t('editor.toolbar.newTip')}">${t('editor.toolbar.new')}</button>
      </div>

      <!-- Tab strip -->
      <div class="tab-strip">
        ${['piso', 'habitacion', 'entidades'].map(tab => html`
          <div class="tab ${this.activeTab === tab && this.sidebarTab === 'properties' ? 'active' : ''}"
               @click="${() => { this.activeTab = tab; store.setUI({ sidebarTab: 'properties' }); }}">
            ${{ piso: t('editor.tab.floor'), habitacion: t('editor.tab.room'), entidades: t('editor.tab.entities') }[tab]}
          </div>
        `)}
        <div style="flex:1"></div>
        <div class="tab ${this.sidebarTab === 'yaml' ? 'active' : ''}"
             @click="${() => store.setUI({ sidebarTab: this.sidebarTab === 'yaml' ? 'properties' : 'yaml' })}">
          ${this.yamlSyncStatus ? html`<span class="tab-dot ${this.yamlSyncStatus}"></span>` : ''}
          ${t('editor.sidebar.yaml')}
        </div>
        <div class="tab ${this.sidebarTab === 'preview' ? 'active' : ''}"
             @click="${() => store.setUI({ sidebarTab: this.sidebarTab === 'preview' ? 'properties' : 'preview' })}">
          ${t('editor.sidebar.preview')}
        </div>
      </div>

      <!-- Ribbon content per tab (hidden for full-area YAML/Preview views) -->
      ${isPanel ? '' : html`
        <div class="ribbon">
          ${this.activeTab === 'piso' ? this._renderPiso() : ''}
          ${this.activeTab === 'habitacion' ? this._renderHabitacion() : ''}
          ${this.activeTab === 'entidades' ? this._renderEntidades() : ''}
        </div>
      `}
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
                  @click="${() => store.setActiveTool('select')}" title="${t('editor.tool.selectTip')}">
            <span class="tool-icon">⊹</span>
            <span class="tool-label">${t('editor.tool.select')}</span>
            <span class="tool-shortcut">1</span>
          </button>
        </div>
        <div class="group-label">${t('editor.group.cursor')}</div>
      </div>

      <!-- Floor Selector -->
      <div class="group">
        <div class="group-content">
          ${this.floorCount > 1 ? html`
            <div class="ribbon-select">
              <select .value="${this.currentFloorIndex}"
                      @change="${e => store.setCurrentFloor(parseInt(e.target.value))}">
                ${store.getState().config.floors.map((f, i) => html`
                  <option value="${i}">${f.name || `${t('editor.floor.label')} ${i}`}</option>
                `)}
              </select>
              <span class="ribbon-label">${t('editor.floor.label')}</span>
            </div>
          ` : html`
            <span class="info-text">${this.currentFloorName}</span>
          `}
          <button class="ribbon-btn" @click="${() => store.addFloor()}" title="${t('editor.floor.addTip')}">
            <span class="ribbon-icon">+</span>
            <span class="ribbon-label">${t('editor.floor.add')}</span>
          </button>
          ${this.floorCount > 1 ? html`
            <button class="ribbon-btn" @click="${() => store.duplicateFloor(this.currentFloorIndex)}" title="${t('editor.floor.duplicateTip')}">
              <span class="ribbon-icon">⧉</span>
              <span class="ribbon-label">${t('editor.floor.duplicate')}</span>
            </button>
            <button class="ribbon-btn" @click="${this._confirmRemoveFloor}" title="${t('editor.floor.removeTip')}">
              <span class="ribbon-icon" style="color:#ef4444">✕</span>
              <span class="ribbon-label">${t('editor.floor.remove')}</span>
            </button>
          ` : ''}
        </div>
        <div class="group-label">${t('editor.group.floors')}${this.floorCount > 1 ? ` (${this.floorCount})` : ''}</div>
      </div>

      <!-- Grid & Snap -->
      <div class="group">
        <div class="group-content">
          <button class="ribbon-btn ${this.gridVisible ? 'on' : ''}"
                  @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, visible: !this.gridVisible } })}"
                  title="${t('editor.grid.toggleTip')}">
            <span class="ribbon-icon">⊞</span>
            <span class="ribbon-label">${t('editor.grid.toggle')}</span>
          </button>
          <button class="ribbon-btn ${this.gridSnap ? 'on' : ''}"
                  @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, snap: !this.gridSnap } })}"
                  title="${t('editor.snap.toggleTip')}">
            <span class="ribbon-icon">⊡</span>
            <span class="ribbon-label">${t('editor.snap.toggle')}</span>
          </button>
          <div class="ribbon-input">
            <input type="number" min="5" max="100" step="5"
                   .value="${this.gridSize}"
                   @change="${e => {
        const v = parseInt(e.target.value) || 10;
        store.setUI({ grid: { ...store.getState().ui.grid, size: v } });
      }}"
                   title="${t('editor.grid.sizeTip')}" />
            <span class="ribbon-label">${t('editor.grid.sizeLabel')}</span>
          </div>
          <button class="ribbon-btn ${this.calibrationMode ? 'on' : ''}"
                  @click="${this._toggleCalibration}"
                  title="${t('editor.calibrate.tip')}">
            <span class="ribbon-icon">⇔</span>
            <span class="ribbon-label">${t('editor.calibrate.label')}</span>
          </button>
          <div class="ribbon-select">
            <select .value="${this.angleSnap}"
                    @change="${e => store.setUI({ angleSnap: parseInt(e.target.value) || 0 })}"
                    title="${t('editor.angle.tip')}">
              <option value="0">${t('common.free')}</option>
              <option value="15">15°</option>
              <option value="45">45°</option>
              <option value="90">90°</option>
            </select>
            <span class="ribbon-label">${t('common.angle')}</span>
          </div>
        </div>
        <div class="group-label">${t('editor.group.gridSnap')}</div>
      </div>

      <!-- History -->
      <div class="group">
        <div class="group-content">
          <button class="ribbon-btn" ?disabled="${!this.undoCount}" @click="${() => store.undo()}" title="${t('editor.toolbar.undoTip')}">
            <span class="ribbon-icon">↩</span>
            <span class="ribbon-label">${t('editor.toolbar.undo')}</span>
          </button>
          <button class="ribbon-btn" ?disabled="${!this.redoCount}" @click="${() => store.redo()}" title="${t('editor.toolbar.redoTip')}">
            <span class="ribbon-icon">↪</span>
            <span class="ribbon-label">${t('editor.toolbar.redo')}</span>
          </button>
        </div>
        <div class="group-label">${t('editor.group.history')}</div>
      </div>

      <!-- File -->
      <div class="group">
        <div class="group-content" style="flex-direction:column; align-items:flex-start; justify-content:center; gap:2px;">
          <button class="file-btn" @click="${this._importYaml}" title="${t('editor.file.importYamlTip')}">${t('editor.file.importYaml')}</button>
          <button class="file-btn" @click="${this._clearState}" title="${t('editor.file.newProjectTip')}">${t('editor.file.newProject')}</button>
        </div>
        <div class="group-label">${t('editor.group.file')}</div>
      </div>

      <!-- Background Image -->
      <div class="group">
        <div class="group-content">
          <button class="ribbon-btn" @click="${this._importBackgroundImage}" title="${t('editor.bg.importTip')}">
            <span class="ribbon-icon">🖼</span>
            <span class="ribbon-label">${t('editor.bg.import')}</span>
          </button>
          ${this.bgHasImage ? html`
            <button class="ribbon-btn ${this.bgVisible ? 'on' : ''}"
                    @click="${() => store.setBackgroundImage({ visible: !this.bgVisible })}"
                    title="${t('editor.bg.visibleTip')}">
              <span class="ribbon-icon">${this.bgVisible ? '👁' : '⊘'}</span>
              <span class="ribbon-label">${this.bgVisible ? t('common.visible') : t('common.hidden')}</span>
            </button>
            <button class="ribbon-btn ${!this.bgLocked ? 'on' : ''}"
                    @click="${() => store.setBackgroundImage({ locked: !this.bgLocked })}"
                    title="${this.bgLocked ? t('editor.bg.unlockTip') : t('editor.bg.lockTip')}">
              <span class="ribbon-icon">${this.bgLocked ? '🔒' : '🔓'}</span>
              <span class="ribbon-label">${this.bgLocked ? t('common.locked') : t('common.unlocked')}</span>
            </button>
            <div class="ribbon-slider">
              <input type="range" min="0" max="100" step="5"
                     .value="${Math.round(this.bgOpacity * 100)}"
                     @input="${e => store.setBackgroundImage({ opacity: parseInt(e.target.value) / 100 })}"
                     title="${t('editor.bg.opacityTip')}" />
              <span class="slider-value">${Math.round(this.bgOpacity * 100)}%</span>
              <span class="ribbon-label">${t('common.opacity')}</span>
            </div>
            <button class="ribbon-btn" @click="${this._clearBackgroundImage}" title="${t('editor.bg.clearTip')}">
              <span class="ribbon-icon" style="color:#ef4444">✕</span>
              <span class="ribbon-label">${t('editor.bg.clear')}</span>
            </button>
          ` : ''}
        </div>
        <div class="group-label">${t('editor.group.background')}</div>
      </div>

      <!-- Stats -->
      <div class="group">
        <div class="group-content">
          <span class="info-text">${t('editor.stats.full', { rooms: this.roomCount, doors: this.doorCount, windows: this.windowCount, entities: this.entityCount })}</span>
        </div>
        <div class="group-label">${t('common.info')}</div>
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
                  @click="${() => store.setActiveTool('select')}" title="${t('editor.tool.selectTip')}">
            <span class="tool-icon">⊹</span>
            <span class="tool-label">${t('editor.tool.select')}</span>
            <span class="tool-shortcut">1</span>
          </button>
          <button class="tool-btn ${this.activeTool === 'room' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('room')}" title="${t('editor.tool.roomTip')}">
            <span class="tool-icon">⬡</span>
            <span class="tool-label">${t('editor.tool.room')}</span>
            <span class="tool-shortcut">2</span>
          </button>
        </div>
        <div class="group-label">${t('editor.group.room')}</div>
      </div>

      <!-- Edit Points -->
      <div class="group">
        <div class="group-content">
          <button class="tool-btn ${this.editPoints ? 'active' : ''}"
                  @click="${this._toggleEditPoints}"
                  title="${t('editor.edit.editTip')}">
            <span class="tool-icon">◇</span>
            <span class="tool-label">${this.editPoints ? t('editor.edit.editing') : t('editor.edit.edit')}</span>
            <span class="tool-shortcut">${t('editor.edit.points')}</span>
          </button>
          ${this.editPoints ? html`
            <button class="tool-btn" @click="${this._exitEditPoints}" title="${t('editor.edit.exitTip')}">
              <span class="tool-icon" style="color:#ef4444">✕</span>
              <span class="tool-label">${t('editor.edit.exit')}</span>
            </button>
          ` : ''}
        </div>
        <div class="group-label">${t('editor.group.editing')}</div>
      </div>

      <!-- Openings -->
      <div class="group">
        <div class="group-content">
          <button class="tool-btn ${this.activeTool === 'door' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('door')}" title="${t('editor.tool.doorTip')}">
            <span class="tool-icon">🚪</span>
            <span class="tool-label">${t('editor.tool.door')}</span>
            <span class="tool-shortcut">3</span>
          </button>
          <button class="tool-btn ${this.activeTool === 'window' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('window')}" title="${t('editor.tool.windowTip')}">
            <span class="tool-icon">▢</span>
            <span class="tool-label">${t('editor.tool.window')}</span>
            <span class="tool-shortcut">4</span>
          </button>
        </div>
        <div class="group-label">${t('editor.group.openings')}</div>
      </div>

      <!-- Snap settings (contextual) -->
      <div class="group">
        <div class="group-content">
          <button class="ribbon-btn ${this.gridSnap ? 'on' : ''}"
                  @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, snap: !this.gridSnap } })}"
                  title="${t('editor.snap.toggleTip')}">
            <span class="ribbon-icon">⊡</span>
            <span class="ribbon-label">${t('editor.snap.toggle')}</span>
          </button>
          <div class="ribbon-select">
            <select .value="${this.angleSnap}"
                    @change="${e => store.setUI({ angleSnap: parseInt(e.target.value) || 0 })}"
                    title="${t('editor.angle.wallTip')}">
              <option value="0">${t('common.free')}</option>
              <option value="15">15°</option>
              <option value="45">45°</option>
              <option value="90">90°</option>
            </select>
            <span class="ribbon-label">${t('common.angle')}</span>
          </div>
        </div>
        <div class="group-label">${t('editor.group.settings')}</div>
      </div>

      <!-- Counts -->
      <div class="group">
        <div class="group-content">
          <span class="info-text">${t('editor.stats.rooms', { rooms: this.roomCount, doors: this.doorCount, windows: this.windowCount })}</span>
        </div>
        <div class="group-label">${t('common.info')}</div>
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
                  @click="${() => store.setActiveTool('select')}" title="${t('editor.tool.selectTip')}">
            <span class="tool-icon">⊹</span>
            <span class="tool-label">${t('editor.tool.select')}</span>
            <span class="tool-shortcut">1</span>
          </button>
          <button class="tool-btn ${this.activeTool === 'entity' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('entity')}" title="${t('editor.tool.entityTip')}">
            <span class="tool-icon">◉</span>
            <span class="tool-label">${t('editor.tool.entity')}</span>
            <span class="tool-shortcut">5</span>
          </button>
          <button class="tool-btn ${this.activeTool === 'aesthetic' ? 'active' : ''}"
                  @click="${() => store.setActiveTool('aesthetic')}" title="${t('editor.tool.aestheticTip')}">
            <span class="tool-icon">🛋</span>
            <span class="tool-label">${t('editor.tool.aesthetic')}</span>
            <span class="tool-shortcut">6</span>
          </button>
        </div>
        <div class="group-label">${t('editor.group.place')}</div>
      </div>

      <!-- Quick entity types (informational legend) -->
      <div class="group">
        <div class="group-content" style="gap:8px;">
          <span class="info-text" style="color:#fbbf24;">● ${t('common.entityType.light')}</span>
          <span class="info-text" style="color:#03a9f4;">● ${t('common.entityType.climate')}</span>
          <span class="info-text" style="color:#fb923c;">● ${t('common.entityType.cover')}</span>
          <span class="info-text" style="color:#60a5fa;">● ${t('common.entityType.sensor')}</span>
          <span class="info-text" style="color:#a78bfa;">● ${t('common.entityType.camera')}</span>
          <span class="info-text" style="color:#34d399;">● ${t('common.entityType.switch')}</span>
          <span class="info-text" style="color:#9ca3af;">● ${t('common.entityType.other')}</span>
        </div>
        <div class="group-label">${t('editor.group.types')}</div>
      </div>

      <!-- Counts -->
      <div class="group">
        <div class="group-content">
          <span class="info-text">${t('editor.stats.entities', { entities: this.entityCount, rooms: this.roomCount })}</span>
        </div>
        <div class="group-label">${t('common.info')}</div>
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

  _duplicateSelection() {
    const multi = store.getState().ui.multiSelection || [];
    if (multi.length > 0) {
      store.duplicateMultiSelection(); // pushes its own history
    } else {
      store.duplicateSelection(); // pushes its own history via duplicateMultiSelection
    }
  }

  _deleteSelection() {
    const multi = store.getState().ui.multiSelection || [];
    store.pushHistory();
    if (multi.length > 0) {
      store.deleteMultiSelection();
    } else {
      store.deleteSelection();
    }
  }

  _confirmRemoveFloor() {
    const floors = store.getState().config.floors;
    const name = floors[this.currentFloorIndex]?.name || `${t('editor.floor.label')} ${this.currentFloorIndex}`;
    if (!confirm(t('editor.floor.confirmRemove', { name }))) return;
    store.removeFloor(this.currentFloorIndex);
  }

  /* ── Actions ── */
  _clearState() {
    if (!confirm(t('editor.file.clearConfirm'))) return;
    autoSave.clear();
    store.setConfig({ title: '', north_offset: 0, levels: 1, floors: [], rooms: [], doors: [], windows: [], entities: [], aesthetics: [] });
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

  _exportPng() {
    const canvas = document.querySelector('editor-canvas');
    canvas?.exportPng();
  }

  _importYaml() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.yaml,.yml,.txt,.sh3d,.dxf,.svg';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const { importFile } = await import('../importers/importer-registry.js');
        const result = await importFile(file);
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
          store.setUI({
            importPending: { file: file.name, result, summary, warnings }
          });
        } else {
          alert(t('editor.import.parseFailed') + (result.errors?.join('\n') || t('editor.import.unknownError')));
        }
      } catch (err) {
        console.error('Import error:', err);
        alert(t('editor.import.error') + err.message);
      }
    };
    input.click();
  }

  _applyImportReplace() {
    const pending = this.importPending;
    if (!pending?.result?.config) return;
    store.setConfig(pending.result.config);
    store.setUI({ selection: null, importPending: null });
  }

  _applyImportMerge() {
    const pending = this.importPending;
    if (!pending?.result?.config) return;
    store.mergeConfig(pending.result.config);
    store.setUI({ selection: null, importPending: null });
  }

  _cancelImport() {
    store.setUI({ importPending: null });
  }

  _toggleCalibration() {
    const next = !store.getState().ui.calibrationMode;
    store.setUI({ calibrationMode: next, calibrationPoints: next ? [] : undefined });
  }

  _applyCalibration() {
    const input = this.shadowRoot?.getElementById('calibrate-cm');
    const realCm = parseFloat(input?.value);
    if (!realCm || realCm <= 0) return;
    const [p1, p2] = this.calibrationPoints || [];
    if (!p1 || !p2) return;
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (dist < 1e-6) return;
    const scale_factor = realCm / dist;
    store.setConfig({ scale_factor });
    store.setUI({ calibrationMode: false, calibrationPoints: [] });
  }

  _cancelCalibration() {
    store.setUI({ calibrationMode: false, calibrationPoints: [] });
  }
}
customElements.define('editor-toolbar', EditorToolbar);
