import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon } from '../utils/icons.js';

/**
 * Always-accessible vertical left tool rail (CAD / Figma style).
 * Eliminates ribbon tab hunting: every drawing tool and canvas helper is 1 click away.
 */
export class EditorToolRail extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      width: 52px;
      background: #171a21;
      border-right: 1px solid #262c3a;
      padding: 8px 0;
      gap: 4px;
      user-select: none;
      position: relative;
      z-index: 40;
    }

    .rail-group {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      width: 100%;
    }

    .rail-sep {
      width: 28px;
      height: 1px;
      background: #283040;
      margin: 6px 0;
    }

    .rail-spacer { flex: 1; }

    .rail-btn {
      position: relative;
      width: 38px;
      height: 38px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 9px;
      color: #94a3b8;
      cursor: pointer;
      transition: background 0.14s, color 0.14s, border-color 0.14s, transform 0.1s;
    }
    .rail-btn:hover {
      background: #232938;
      color: #f1f5f9;
      border-color: #334155;
    }
    .rail-btn.active {
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      border-color: #3b82f6;
      color: #ffffff;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35);
    }
    .rail-btn.on {
      background: rgba(20, 184, 166, 0.18);
      border-color: rgba(20, 184, 166, 0.55);
      color: #2dd4bf;
    }
    .rail-kbd {
      position: absolute;
      right: 3px;
      bottom: 2px;
      font-size: 8px;
      font-weight: 700;
      opacity: 0.55;
      line-height: 1;
    }
    .rail-btn.active .rail-kbd { opacity: 0.9; }

    /* Background image floating popover */
    .bg-popover {
      position: absolute;
      left: 56px;
      bottom: 64px;
      width: 230px;
      background: #1b202b;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 12px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
      z-index: 200;
      display: flex;
      flex-direction: column;
      gap: 10px;
      color: #e2e8f0;
      font-size: 12px;
    }
    .pop-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #94a3b8;
    }
    .pop-close {
      background: none;
      border: none;
      color: #64748b;
      cursor: pointer;
      display: flex;
      padding: 2px;
      border-radius: 4px;
    }
    .pop-close:hover { color: #f8fafc; background: rgba(255,255,255,0.08); }
    .pop-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 10px;
      border-radius: 7px;
      border: 1px solid #334155;
      background: #252c3b;
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.14s;
    }
    .pop-btn:hover { background: #2f384c; border-color: #475569; }
    .pop-btn.primary { background: #2563eb; border-color: #3b82f6; color: #fff; }
    .pop-btn.primary:hover { background: #1d4ed8; }
    .pop-btn.active { background: rgba(20, 184, 166, 0.2); border-color: #14b8a6; color: #5eead4; }
    .pop-btn.danger { color: #f87171; border-color: rgba(239, 68, 68, 0.35); background: rgba(239, 68, 68, 0.1); }
    .pop-btn.danger:hover { background: rgba(239, 68, 68, 0.2); }
    .pop-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .pop-slider {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 11px;
      color: #94a3b8;
    }
    .pop-slider-head { display: flex; justify-content: space-between; }
    .pop-slider input[type="range"] {
      width: 100%;
      accent-color: #3b82f6;
      cursor: pointer;
    }
  `;

  static properties = {
    activeTool: { state: true },
    editPoints: { state: true },
    gridVisible: { state: true },
    gridSnap: { state: true },
    calibrationMode: { state: true },
    traceMode: { state: true },
    bgHasImage: { state: true },
    bgVisible: { state: true },
    bgOpacity: { state: true },
    bgLocked: { state: true },
    _bgPopoverOpen: { state: true },
  };

  constructor() {
    super();
    this._bgPopoverOpen = false;
    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui') this._syncUI(store.getState().ui);
    };
    this._onDocClick = (e) => {
      if (!this._bgPopoverOpen) return;
      const path = e.composedPath?.() || [];
      if (!path.includes(this)) this._bgPopoverOpen = false;
    };
    this._syncUI(store.getState().ui);
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
    document.addEventListener('click', this._onDocClick);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    document.removeEventListener('click', this._onDocClick);
  }

  _syncUI(ui) {
    this.activeTool = ui.activeTool || 'select';
    this.editPoints = ui.editPoints ?? false;
    this.gridVisible = ui.grid?.visible ?? true;
    this.gridSnap = ui.grid?.snap ?? true;
    this.calibrationMode = ui.calibrationMode ?? false;
    this.traceMode = ui.traceMode ?? false;
    const bg = ui.backgroundImage || {};
    this.bgHasImage = !!bg.url;
    this.bgVisible = bg.visible ?? true;
    this.bgOpacity = bg.opacity ?? 0.3;
    this.bgLocked = bg.locked ?? true;
  }

  _selectTool(tool) {
    if (tool === 'entity' || tool === 'aesthetic') {
      store.setUI({ activeTool: tool, pendingPreset: null });
    } else {
      store.setActiveTool(tool);
    }
  }

  _toggleEditPoints() {
    const on = !this.editPoints;
    store.setUI({ editPoints: on, subSelection: on ? store.getState().ui.subSelection : null });
  }

  _toggleCalibration() {
    const next = !store.getState().ui.calibrationMode;
    store.setUI({ calibrationMode: next, calibrationPoints: next ? [] : [] });
  }

  _uploadBgImage() {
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

  _clearBgImage() {
    this.dispatchEvent(new CustomEvent('clear-background-image', {
      bubbles: true,
      composed: true,
    }));
    this._bgPopoverOpen = false;
  }

  render() {
    return html`
      <div class="rail-group">
        <button class="rail-btn ${this.activeTool === 'select' && !this.editPoints ? 'active' : ''}"
                @click="${() => { store.setUI({ editPoints: false }); this._selectTool('select'); }}"
                title="${t('editor.tool.selectTip')}">
          ${uiIcon('select', 19)}
          <span class="rail-kbd">1</span>
        </button>

        <button class="rail-btn ${this.activeTool === 'room' ? 'active' : ''}"
                @click="${() => this._selectTool('room')}"
                title="${t('editor.tool.roomTip')}">
          ${uiIcon('room', 19)}
          <span class="rail-kbd">2</span>
        </button>

        <button class="rail-btn ${this.editPoints ? 'active' : ''}"
                @click="${this._toggleEditPoints}"
                title="${t('editor.edit.editTip')} (R)">
          ${uiIcon('editPoints', 18)}
          <span class="rail-kbd">R</span>
        </button>

        <div class="rail-sep"></div>

        <button class="rail-btn ${this.activeTool === 'door' ? 'active' : ''}"
                @click="${() => this._selectTool('door')}"
                title="${t('editor.tool.doorTip')}">
          ${uiIcon('door', 19)}
          <span class="rail-kbd">3</span>
        </button>

        <button class="rail-btn ${this.activeTool === 'window' ? 'active' : ''}"
                @click="${() => this._selectTool('window')}"
                title="${t('editor.tool.windowTip')}">
          ${uiIcon('window', 19)}
          <span class="rail-kbd">4</span>
        </button>

        <div class="rail-sep"></div>

        <button class="rail-btn ${this.activeTool === 'entity' ? 'active' : ''}"
                @click="${() => this._selectTool('entity')}"
                title="${t('editor.tool.entityTip')}">
          ${uiIcon('entity', 19)}
          <span class="rail-kbd">5</span>
        </button>

        <button class="rail-btn ${this.activeTool === 'aesthetic' ? 'active' : ''}"
                @click="${() => this._selectTool('aesthetic')}"
                title="${t('editor.tool.aestheticTip')}">
          ${uiIcon('furniture', 19)}
          <span class="rail-kbd">6</span>
        </button>
      </div>

      <div class="rail-spacer"></div>

      <div class="rail-group">
        <button class="rail-btn ${this.calibrationMode ? 'on' : ''}"
                @click="${this._toggleCalibration}"
                title="${t('editor.calibrate.tip')}">
          ${uiIcon('ruler', 17)}
        </button>

        ${this.bgHasImage ? html`
          <button class="rail-btn ${this.traceMode ? 'on' : ''}"
                  @click="${() => store.setUI({ traceMode: !this.traceMode, calibrationMode: false, activeTool: 'select' })}"
                  title="${t('editor.trace.tip')}">
            ${uiIcon('sparkles', 17)}
          </button>
        ` : ''}

        <button class="rail-btn ${this.bgHasImage ? 'on' : ''}"
                @click="${(e) => { e.stopPropagation(); this._bgPopoverOpen = !this._bgPopoverOpen; }}"
                title="${t('editor.group.background')}">
          ${uiIcon('image', 17)}
        </button>

        <div class="rail-sep"></div>

        <button class="rail-btn ${this.gridVisible ? 'on' : ''}"
                @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, visible: !this.gridVisible } })}"
                title="${t('editor.grid.toggleTip')}">
          ${uiIcon('grid', 17)}
          <span class="rail-kbd">G</span>
        </button>

        <button class="rail-btn ${this.gridSnap ? 'on' : ''}"
                @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, snap: !this.gridSnap } })}"
                title="${t('editor.snap.toggleTip')}">
          ${uiIcon('snap', 17)}
          <span class="rail-kbd">S</span>
        </button>
      </div>

      ${this._bgPopoverOpen ? html`
        <div class="bg-popover" @click="${(e) => e.stopPropagation()}">
          <div class="pop-head">
            <span>${t('editor.group.background')}</span>
            <button class="pop-close" @click="${() => { this._bgPopoverOpen = false; }}">${uiIcon('close', 14)}</button>
          </div>
          <button class="pop-btn primary" @click="${this._uploadBgImage}">
            ${uiIcon('image', 14)} ${t('editor.bg.import')}
          </button>
          ${this.bgHasImage ? html`
            <div class="pop-row">
              <button class="pop-btn ${this.bgVisible ? 'active' : ''}"
                      @click="${() => store.setBackgroundImage({ visible: !this.bgVisible })}">
                ${uiIcon(this.bgVisible ? 'eye' : 'eyeOff', 14)}
                ${this.bgVisible ? t('common.visible') : t('common.hidden')}
              </button>
              <button class="pop-btn ${!this.bgLocked ? 'active' : ''}"
                      @click="${() => store.setBackgroundImage({ locked: !this.bgLocked })}">
                ${uiIcon(this.bgLocked ? 'lock' : 'unlock', 14)}
                ${this.bgLocked ? t('common.locked') : t('common.unlocked')}
              </button>
            </div>
            <div class="pop-slider">
              <div class="pop-slider-head">
                <span>${t('common.opacity')}</span>
                <span>${Math.round(this.bgOpacity * 100)}%</span>
              </div>
              <input type="range" min="0" max="100" step="5"
                     .value="${Math.round(this.bgOpacity * 100)}"
                     @input="${(e) => store.setBackgroundImage({ opacity: parseInt(e.target.value, 10) / 100 })}" />
            </div>
            <button class="pop-btn danger" @click="${this._clearBgImage}">
              ${uiIcon('trash', 13)} ${t('editor.bg.clear')}
            </button>
          ` : ''}
        </div>
      ` : ''}
    `;
  }
}

if (!customElements.get('editor-tool-rail')) {
  customElements.define('editor-tool-rail', EditorToolRail);
}
