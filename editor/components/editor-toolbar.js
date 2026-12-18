import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { autoSave } from '../utils/auto-save.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon } from '../utils/icons.js';
import { EDITOR_TEMPLATES, getTemplateConfig } from '../utils/templates.js';

/**
 * Compact, modern single-row Studio Header Bar (48px).
 * Replaces the old 3-tier MS-Office ribbon with:
 * - Left: Brand + inline editable project title + Floor switcher pill
 * - Center: Workspace mode segmented control (Design | Split | Preview | YAML)
 * - Right: Undo/Redo + Templates menu + File menu + Panel toggles + Shortcuts (?)
 */
export class EditorToolbar extends LitElement {
  static styles = css`
    :host {
      display: flex;
      align-items: center;
      height: 48px;
      padding: 0 12px;
      background: #14171f;
      border-bottom: 1px solid #262c3a;
      gap: 10px;
      user-select: none;
      position: relative;
      z-index: 60;
      color: #e2e8f0;
    }

    /* ── Left: Brand + Title + Floor ── */
    .cluster {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .cluster.left { flex: 1; }
    .cluster.center { flex: 0 0 auto; justify-content: center; }
    .cluster.right { flex: 1; justify-content: flex-end; }

    .brand {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 30px;
      height: 30px;
      border-radius: 8px;
      background: linear-gradient(135deg, rgba(59, 130, 246, 0.25), rgba(20, 184, 166, 0.2));
      border: 1px solid rgba(96, 165, 250, 0.35);
      color: #60a5fa;
      flex-shrink: 0;
    }

    .title-input {
      background: transparent;
      border: 1px solid transparent;
      border-radius: 6px;
      color: #f1f5f9;
      font-size: 13px;
      font-weight: 600;
      padding: 4px 8px;
      width: 155px;
      min-width: 90px;
      transition: all 0.15s;
    }
    .title-input:hover { background: rgba(255, 255, 255, 0.04); border-color: #2c3445; }
    .title-input:focus { background: #1e2330; border-color: #3b82f6; outline: none; }
    .title-input::placeholder { color: #64748b; font-weight: 500; }

    .v-sep {
      width: 1px;
      height: 20px;
      background: #283040;
      margin: 0 2px;
      flex-shrink: 0;
    }

    /* Floor pill */
    .floor-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      background: #1c212d;
      border: 1px solid #2c3445;
      border-radius: 8px;
      padding: 2px 4px 2px 8px;
      height: 30px;
      box-sizing: border-box;
    }
    .floor-icon { color: #38bdf8; display: inline-flex; margin-right: 2px; }
    .floor-select {
      background: transparent;
      border: none;
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      outline: none;
      padding-right: 4px;
    }
    .floor-select option { background: #1c212d; color: #e2e8f0; }
    .floor-name {
      font-size: 11px;
      font-weight: 600;
      color: #cbd5e1;
      padding-right: 4px;
      white-space: nowrap;
    }
    .pill-icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border: none;
      background: transparent;
      color: #94a3b8;
      border-radius: 5px;
      cursor: pointer;
      transition: all 0.12s;
    }
    .pill-icon-btn:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
    .pill-icon-btn.danger:hover { background: rgba(239, 68, 68, 0.2); color: #f87171; }

    /* ── Center: Segmented Mode Switcher ── */
    .mode-switch {
      display: inline-flex;
      align-items: center;
      background: #0f1218;
      border: 1px solid #262c3a;
      border-radius: 9px;
      padding: 3px;
      gap: 2px;
    }
    .mode-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 11px;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: #94a3b8;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
      white-space: nowrap;
    }
    .mode-btn:hover { color: #f1f5f9; background: rgba(255, 255, 255, 0.05); }
    .mode-btn.active {
      background: #2563eb;
      color: #ffffff;
      box-shadow: 0 2px 8px rgba(37, 99, 235, 0.35);
    }
    .tab-dot {
      display: inline-block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
    }
    .tab-dot.ok { background: #22c55e; }
    .tab-dot.editing, .tab-dot.warnings { background: #eab308; }
    .tab-dot.error { background: #ef4444; }

    /* ── Right: Actions & Menus ── */
    .hdr-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 30px;
      padding: 0 9px;
      background: #1c212d;
      border: 1px solid #2c3445;
      border-radius: 7px;
      color: #cbd5e1;
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.14s;
      white-space: nowrap;
    }
    .hdr-btn:hover { background: #262d3d; border-color: #3f4b63; color: #ffffff; }
    .hdr-btn.icon-only { width: 30px; padding: 0; justify-content: center; }
    .hdr-btn.active { background: rgba(59, 130, 246, 0.2); border-color: #3b82f6; color: #93c5fd; }
    .hdr-btn:disabled { opacity: 0.32; cursor: default; pointer-events: none; }

    .dropdown-wrap { position: relative; }
    .dropdown-menu {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      min-width: 210px;
      background: #1b202b;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 5px;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
      z-index: 200;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .menu-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 10px;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: #e2e8f0;
      font-size: 12px;
      cursor: pointer;
      text-align: left;
      transition: background 0.12s;
    }
    .menu-item:hover { background: #293245; }
    .menu-item.danger { color: #f87171; }
    .menu-item.danger:hover { background: rgba(239, 68, 68, 0.16); }
    .menu-item-sub { font-size: 10px; color: #64748b; margin-left: auto; }
    .menu-sep { height: 1px; background: #2c3445; margin: 4px 6px; }

    /* ── Modals (Import, Calibrate, Shortcuts) ── */
    .overlay {
      position: fixed;
      inset: 0;
      background: rgba(6, 10, 18, 0.72);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
    }
    .modal {
      background: #1b202b;
      border: 1px solid #334155;
      border-radius: 12px;
      padding: 20px;
      min-width: 360px;
      max-width: 92vw;
      max-height: 85vh;
      overflow-y: auto;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
      color: #e2e8f0;
    }
    .modal-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }
    .modal-title { font-size: 14px; font-weight: 700; color: #f8fafc; display: flex; align-items: center; gap: 8px; }
    .modal-summary { font-size: 12px; color: #94a3b8; margin-bottom: 8px; }
    .modal-warnings { font-size: 11px; color: #f59e0b; margin-bottom: 12px; white-space: pre-wrap; }
    .modal-actions { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; margin-top: 14px; }
    .modal-btn {
      padding: 7px 14px;
      border: none;
      border-radius: 7px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .modal-btn.replace { background: #2563eb; color: #fff; }
    .modal-btn.replace:hover { background: #1d4ed8; }
    .modal-btn.merge { background: #16a34a; color: #fff; }
    .modal-btn.merge:hover { background: #15803d; }
    .modal-btn.cancel { background: #334155; color: #e2e8f0; }
    .modal-btn.cancel:hover { background: #475569; }
    .calibrate-input {
      width: 140px;
      padding: 8px 12px;
      margin: 10px 0;
      background: #11151d;
      border: 1px solid #334155;
      border-radius: 7px;
      color: #f8fafc;
      font-size: 14px;
    }

    /* Shortcuts grid */
    .shortcuts-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(220px, 1fr));
      gap: 8px 18px;
      margin-top: 8px;
    }
    .shortcut-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 5px 0;
      border-bottom: 1px solid #252c3b;
      font-size: 12px;
      color: #cbd5e1;
    }
    kbd {
      background: #0f131a;
      border: 1px solid #334155;
      border-bottom-width: 2px;
      border-radius: 5px;
      padding: 2px 6px;
      font-size: 10.5px;
      font-family: ui-monospace, SFMono-Regular, monospace;
      color: #93c5fd;
      white-space: nowrap;
    }

    /* Narrow hosts (e.g. HA's card dialog): icon-only buttons; labels stay as accessible names */
    @container fp-toolbar (max-width: 860px) {
      .title-input, .v-sep { display: none; }
      .mode-btn, .dropdown-wrap > .hdr-btn { font-size: 0; gap: 0; }
    }
  `;

  static properties = {
    sidebarTab: { state: true },
    yamlSyncStatus: { state: true },
    undoCount: { state: true },
    redoCount: { state: true },
    projectTitle: { state: true },
    floorCount: { state: true },
    currentFloorIndex: { state: true },
    currentFloorName: { state: true },
    importPending: { state: true },
    calibrationPoints: { state: true },
    leftOpen: { type: Boolean },
    rightOpen: { type: Boolean },
    _openMenu: { state: true },
    _showShortcuts: { state: true },
  };

  constructor() {
    super();
    this.sidebarTab = 'properties';
    this.yamlSyncStatus = null;
    this.leftOpen = true;
    this.rightOpen = true;
    this._openMenu = null;
    this._showShortcuts = false;

    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui') this._syncUI(store.getState().ui);
      if (e.detail?.type === 'config') this._syncConfig(store.getState().config);
    };
    this._onYamlSyncStatus = (e) => { this.yamlSyncStatus = e.detail?.status ?? null; };
    this._onToggleShortcuts = () => { this._showShortcuts = !this._showShortcuts; };
    this._onOpenImport = () => this._importYaml();
    this._onLoadTemplateEvt = (e) => { if (e.detail?.id) this._loadTemplate(e.detail.id); };
    this._onDocClick = (e) => {
      if (!this._openMenu) return;
      const path = e.composedPath?.() || [];
      if (!path.includes(this)) this._openMenu = null;
    };

    this._syncUI(store.getState().ui);
    this._syncConfig(store.getState().config);
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
    document.addEventListener('yaml-sync-status', this._onYamlSyncStatus);
    document.addEventListener('editor-toggle-shortcuts', this._onToggleShortcuts);
    document.addEventListener('editor-open-import', this._onOpenImport);
    document.addEventListener('editor-load-template', this._onLoadTemplateEvt);
    document.addEventListener('click', this._onDocClick);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    document.removeEventListener('yaml-sync-status', this._onYamlSyncStatus);
    document.removeEventListener('editor-toggle-shortcuts', this._onToggleShortcuts);
    document.removeEventListener('editor-open-import', this._onOpenImport);
    document.removeEventListener('editor-load-template', this._onLoadTemplateEvt);
    document.removeEventListener('click', this._onDocClick);
  }

  _syncUI(ui) {
    this.sidebarTab = ui.sidebarTab || 'properties';
    this.undoCount = ui.undoCount || 0;
    this.redoCount = ui.redoCount || 0;
    this.currentFloorIndex = ui.currentFloorIndex ?? 0;
    this.importPending = ui.importPending ?? null;
    this.calibrationPoints = ui.calibrationPoints ?? [];
    this._syncConfig(store.getState().config);
  }

  _syncConfig(config) {
    this.projectTitle = config.title || '';
    this.floorCount = config.floors?.length || 0;
    const idx = this.currentFloorIndex ?? 0;
    const floor = config.floors?.[idx];
    this.currentFloorName = floor?.name || t('common.floor.single');
  }

  _toggleMenu(e, name) {
    e.stopPropagation();
    this._openMenu = this._openMenu === name ? null : name;
  }

  _setMode(mode) {
    store.setUI({ sidebarTab: mode });
  }

  _togglePanel(side) {
    this.dispatchEvent(new CustomEvent('editor-toggle-panel', {
      detail: { side },
      bubbles: true,
      composed: true,
    }));
  }

  _loadTemplate(templateId) {
    this._openMenu = null;
    const cur = store.getState().config;
    const hasContent = (cur.rooms?.length || 0) > 0 || (cur.entities?.length || 0) > 0;
    if (hasContent && !confirm(t('editor.templates.confirm'))) return;
    const cfg = getTemplateConfig(templateId);
    if (!cfg) return;
    store.pushHistory();
    store.setConfig(cfg);
    store.setUI({
      selection: null,
      subSelection: null,
      multiSelection: [],
      multiSubSelection: [],
      currentFloorIndex: 0,
      editPoints: false,
    });
    requestAnimationFrame(() => document.dispatchEvent(new CustomEvent('editor-fit-content')));
  }

  _confirmRemoveFloor() {
    const floors = store.getState().config.floors;
    const name = floors[this.currentFloorIndex]?.name || `${t('editor.floor.label')} ${this.currentFloorIndex}`;
    if (!confirm(t('editor.floor.confirmRemove', { name }))) return;
    store.removeFloor(this.currentFloorIndex);
  }

  _clearState() {
    this._openMenu = null;
    if (!confirm(t('editor.file.clearConfirm'))) return;
    autoSave.clear();
    store.setConfig({
      title: '', north_offset: 0, scale_factor: 1,
      levels: 1, floors: [], rooms: [], doors: [], windows: [], entities: [], aesthetics: []
    });
    store.setUI({
      selection: null, subSelection: null,
      multiSelection: [], multiSubSelection: [],
      currentFloorIndex: 0, editPoints: false,
    });
    this.dispatchEvent(new CustomEvent('clear-background-image', { bubbles: true, composed: true }));
  }

  _importBackgroundImage() {
    this._openMenu = null;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/svg+xml,image/webp';
    input.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      this.dispatchEvent(new CustomEvent('load-background-image', {
        detail: { url },
        bubbles: true,
        composed: true,
      }));
    };
    input.click();
  }

  async _exportYaml() {
    this._openMenu = null;
    const { configToYaml } = await import('../utils/yaml-serializer.js');
    store.getFloors();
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
    this._openMenu = null;
    const canvas = this.getRootNode().querySelector('editor-canvas');
    canvas?.exportPng();
  }

  _importYaml() {
    this._openMenu = null;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.yaml,.yml,.txt,.sh3d,.dxf,.svg';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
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
    requestAnimationFrame(() => document.dispatchEvent(new CustomEvent('editor-fit-content')));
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

  render() {
    const pending = this.importPending;
    const isDesignLike = this.sidebarTab === 'properties' || this.sidebarTab === 'split';

    return html`
      <!-- Modals -->
      ${pending ? html`
        <div class="overlay" @click="${this._cancelImport}">
          <div class="modal" @click="${(e) => e.stopPropagation()}">
            <div class="modal-head">
              <div class="modal-title">${uiIcon('import', 16)} ${t('editor.import.title', { filename: pending.file })}</div>
            </div>
            <div class="modal-summary">${pending.summary}</div>
            ${pending.warnings ? html`<div class="modal-warnings">${pending.warnings}</div>` : ''}
            <div class="modal-actions">
              <button class="modal-btn replace" @click="${this._applyImportReplace}">${t('editor.import.replace')}</button>
              <button class="modal-btn merge" @click="${this._applyImportMerge}">${t('editor.import.merge')}</button>
              <button class="modal-btn cancel" @click="${this._cancelImport}">${t('editor.import.cancel')}</button>
            </div>
          </div>
        </div>
      ` : ''}

      ${this.calibrationPoints?.length === 2 ? html`
        <div class="overlay" @click="${this._cancelCalibration}">
          <div class="modal" @click="${(e) => e.stopPropagation()}">
            <div class="modal-head">
              <div class="modal-title">${uiIcon('ruler', 16)} ${t('editor.calibrate.title')}</div>
            </div>
            <div class="modal-summary">${t('editor.calibrate.prompt')}</div>
            <input type="number" min="0.1" step="0.1" id="calibrate-cm" placeholder="350" class="calibrate-input" />
            <div class="modal-actions">
              <button class="modal-btn merge" @click="${this._applyCalibration}">${t('editor.calibrate.apply')}</button>
              <button class="modal-btn cancel" @click="${this._cancelCalibration}">${t('editor.calibrate.cancel')}</button>
            </div>
          </div>
        </div>
      ` : ''}

      ${this._showShortcuts ? html`
        <div class="overlay" @click="${() => { this._showShortcuts = false; }}">
          <div class="modal" @click="${(e) => e.stopPropagation()}">
            <div class="modal-head">
              <div class="modal-title">${uiIcon('keyboard', 16)} ${t('editor.shortcuts.title')}</div>
              <button class="pill-icon-btn" @click="${() => { this._showShortcuts = false; }}">${uiIcon('close', 16)}</button>
            </div>
            <div class="shortcuts-grid">
              <div class="shortcut-row"><span>${t('editor.tool.select')}</span><kbd>1 / V</kbd></div>
              <div class="shortcut-row"><span>${t('editor.tool.room')}</span><kbd>2</kbd></div>
              <div class="shortcut-row"><span>${t('editor.tool.door')}</span><kbd>3</kbd></div>
              <div class="shortcut-row"><span>${t('editor.tool.window')}</span><kbd>4</kbd></div>
              <div class="shortcut-row"><span>${t('editor.tool.entity')}</span><kbd>5</kbd></div>
              <div class="shortcut-row"><span>${t('editor.tool.aesthetic')}</span><kbd>6</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.nudge')}</span><kbd>↑ ↓ ← →</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.nudgeFine')}</span><kbd>Shift + ↑↓←→</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.rotate15')}</span><kbd>Q / E</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.rotateWheel')}</span><kbd>Alt + Wheel</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.rotate90')}</span><kbd>R</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.duplicate')}</span><kbd>Ctrl + D</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.copyPaste')}</span><kbd>Ctrl + C / V</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.pasteInPlace')}</span><kbd>Ctrl + Shift + V</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.group')}</span><kbd>Ctrl + G</kbd></div>
              <div class="shortcut-row"><span>${t('editor.lock.lock')}</span><kbd>L</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.delete')}</span><kbd>Del / Backspace</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.undoRedo')}</span><kbd>Ctrl + Z / Y</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.gridSnap')}</span><kbd>G / S</kbd></div>
              <div class="shortcut-row"><span>${t('editor.status.fit')}</span><kbd>F</kbd></div>
              <div class="shortcut-row"><span>${t('editor.shortcuts.pan')}</span><kbd>Space + Drag</kbd></div>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- Left Cluster: Brand + Title + Floor Switcher -->
      <div class="cluster left">
        <span class="brand" title="${t('editor.title')}">${uiIcon('blueprint', 16)}</span>
        <input class="title-input"
               type="text"
               .value="${this.projectTitle}"
               placeholder="${t('editor.title')}"
               @change="${(e) => store.setConfig({ title: e.target.value })}" />

        <div class="v-sep"></div>

        <div class="floor-pill">
          <span class="floor-icon">${uiIcon('floors', 13)}</span>
          ${this.floorCount > 1 ? html`
            <select class="floor-select"
                    .value="${String(this.currentFloorIndex)}"
                    @change="${(e) => store.setCurrentFloor(parseInt(e.target.value, 10))}">
              ${store.getState().config.floors.map((f, i) => html`
                <option value="${i}">${f.name || `${t('editor.floor.label')} ${i}`}</option>
              `)}
            </select>
          ` : html`<span class="floor-name">${this.currentFloorName}</span>`}
          <button class="pill-icon-btn" @click="${() => store.addFloor()}" title="${t('editor.floor.addTip')}">
            ${uiIcon('plus', 13)}
          </button>
          ${this.floorCount > 1 ? html`
            <button class="pill-icon-btn" @click="${() => store.duplicateFloor(this.currentFloorIndex)}" title="${t('editor.floor.duplicateTip')}">
              ${uiIcon('duplicate', 12)}
            </button>
            <button class="pill-icon-btn danger" @click="${this._confirmRemoveFloor}" title="${t('editor.floor.removeTip')}">
              ${uiIcon('close', 12)}
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Center Cluster: Workspace Mode Switcher -->
      <div class="cluster center">
        <div class="mode-switch">
          <button class="mode-btn ${this.sidebarTab === 'properties' ? 'active' : ''}"
                  @click="${() => this._setMode('properties')}">
            ${uiIcon('blueprint', 13)} ${t('editor.mode.design')}
          </button>
          <button class="mode-btn ${this.sidebarTab === 'split' ? 'active' : ''}"
                  @click="${() => this._setMode('split')}"
                  title="${t('editor.mode.splitTip')}">
            ${uiIcon('splitView', 13)} ${t('editor.mode.split')}
          </button>
          <button class="mode-btn ${this.sidebarTab === 'preview' ? 'active' : ''}"
                  @click="${() => this._setMode('preview')}">
            ${uiIcon('cube3d', 13)} ${t('editor.sidebar.preview')}
          </button>
          <button class="mode-btn ${this.sidebarTab === 'yaml' ? 'active' : ''}"
                  @click="${() => this._setMode('yaml')}">
            ${this.yamlSyncStatus ? html`<span class="tab-dot ${this.yamlSyncStatus}"></span>` : ''}
            ${uiIcon('yaml', 13)} ${t('editor.sidebar.yaml')}
          </button>
        </div>
      </div>

      <!-- Right Cluster: History + Templates + File + Panels + Shortcuts -->
      <div class="cluster right">
        <button class="hdr-btn icon-only" ?disabled="${!this.undoCount}"
                @click="${() => store.undo()}" title="${t('editor.toolbar.undoTip')}">
          ${uiIcon('undo', 14)}
        </button>
        <button class="hdr-btn icon-only" ?disabled="${!this.redoCount}"
                @click="${() => store.redo()}" title="${t('editor.toolbar.redoTip')}">
          ${uiIcon('redo', 14)}
        </button>

        <div class="v-sep"></div>

        <!-- Templates dropdown -->
        <div class="dropdown-wrap">
          <button class="hdr-btn ${this._openMenu === 'templates' ? 'active' : ''}"
                  @click="${(e) => this._toggleMenu(e, 'templates')}">
            ${uiIcon('sparkles', 13)} ${t('editor.templates.btn')} ${uiIcon('chevronDown', 11)}
          </button>
          ${this._openMenu === 'templates' ? html`
            <div class="dropdown-menu" @click="${(e) => e.stopPropagation()}">
              ${EDITOR_TEMPLATES.map((tpl) => html`
                <button class="menu-item" @click="${() => this._loadTemplate(tpl.id)}">
                  ${uiIcon('home', 14)}
                  <span>${t(`editor.templates.${tpl.id}`)}</span>
                </button>
              `)}
            </div>
          ` : ''}
        </div>

        <!-- File dropdown -->
        <div class="dropdown-wrap">
          <button class="hdr-btn ${this._openMenu === 'file' ? 'active' : ''}"
                  @click="${(e) => this._toggleMenu(e, 'file')}">
            ${uiIcon('folder', 13)} ${t('editor.group.file')} ${uiIcon('chevronDown', 11)}
          </button>
          ${this._openMenu === 'file' ? html`
            <div class="dropdown-menu" @click="${(e) => e.stopPropagation()}">
              <button class="menu-item" @click="${this._importYaml}">
                ${uiIcon('import', 14)} <span>${t('editor.toolbar.import')}</span>
                <span class="menu-item-sub">YAML/DXF/SVG</span>
              </button>
              <button class="menu-item" @click="${this._importBackgroundImage}">
                ${uiIcon('image', 14)} <span>${t('editor.bg.import')}</span>
              </button>
              <div class="menu-sep"></div>
              <button class="menu-item" @click="${this._exportYaml}">
                ${uiIcon('export', 14)} <span>${t('editor.toolbar.export')} YAML</span>
              </button>
              <button class="menu-item" @click="${this._exportPng}">
                ${uiIcon('image', 14)} <span>${t('editor.toolbar.exportPng')}</span>
              </button>
              <div class="menu-sep"></div>
              <button class="menu-item danger" @click="${this._clearState}">
                ${uiIcon('fileNew', 14)} <span>${t('editor.file.newProject')}</span>
              </button>
            </div>
          ` : ''}
        </div>

        ${isDesignLike ? html`
          <div class="v-sep"></div>
          <button class="hdr-btn icon-only ${this.leftOpen ? 'active' : ''}"
                  @click="${() => this._togglePanel('left')}"
                  title="${t('editor.panels.toggleLeft')}">
            ${uiIcon('panelLeft', 15)}
          </button>
          <button class="hdr-btn icon-only ${this.rightOpen ? 'active' : ''}"
                  @click="${() => this._togglePanel('right')}"
                  title="${t('editor.panels.toggleRight')}">
            ${uiIcon('panelRight', 15)}
          </button>
        ` : ''}

        <button class="hdr-btn icon-only ${this._showShortcuts ? 'active' : ''}"
                @click="${() => { this._showShortcuts = !this._showShortcuts; }}"
                title="${t('editor.shortcuts.title')} (?)">
          ${uiIcon('keyboard', 15)}
        </button>
      </div>
    `;
  }
}

if (!customElements.get('editor-toolbar')) {
  customElements.define('editor-toolbar', EditorToolbar);
}
