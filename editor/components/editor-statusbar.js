import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon } from '../utils/icons.js';

/**
 * Interactive Studio Status Bar (28px):
 * Coordinates (X/Z cm), graphic scale bar, Zoom stepper, inline Grid Size & Snap/Angle controls,
 * live element counter, Fit (F) and Recenter (0,0).
 */
export class EditorStatusbar extends LitElement {
  static styles = css`
    :host {
      display: flex;
      align-items: center;
      padding: 0 10px;
      background: #14171f;
      border-top: 1px solid #262c3a;
      font-size: 11px;
      color: #94a3b8;
      gap: 4px;
      height: 100%;
      user-select: none;
    }
    .info { display: flex; gap: 4px; align-items: center; }
    .label { color: #64748b; }
    .value { color: #cbd5e1; font-variant-numeric: tabular-nums; }
    .coord { color: #cbd5e1; font-variant-numeric: tabular-nums; min-width: 58px; }
    .sep { width: 1px; height: 14px; background: #262c3a; margin: 0 6px; }
    .spacer { flex: 1; }

    .bar-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: transparent;
      border: 1px solid transparent;
      color: #94a3b8;
      padding: 2px 6px;
      cursor: pointer;
      border-radius: 5px;
      font-size: 11px;
      line-height: 1.2;
      transition: all 0.12s;
    }
    .bar-btn:hover { background: #1e2432; color: #f8fafc; border-color: #334155; }
    .bar-btn.on { background: rgba(20, 184, 166, 0.16); color: #2dd4bf; border-color: rgba(20, 184, 166, 0.4); }

    .bar-select {
      background: #1a1f2b;
      border: 1px solid #2c3445;
      border-radius: 4px;
      color: #cbd5e1;
      font-size: 10.5px;
      padding: 1px 4px;
      cursor: pointer;
      outline: none;
    }
    .bar-select:focus { border-color: #3b82f6; }

    .scale-bar { display: flex; align-items: center; gap: 5px; }
    .scale-line {
      height: 2px;
      background: #64748b;
      position: relative;
    }
    .scale-line::before, .scale-line::after {
      content: '';
      position: absolute;
      width: 1px;
      height: 6px;
      background: #64748b;
      top: -2px;
    }
    .scale-line::before { left: 0; }
    .scale-line::after { right: 0; }

    .stat-pill {
      font-size: 10.5px;
      color: #94a3b8;
      padding: 1px 8px;
      border-radius: 999px;
      background: #1a1f2b;
      border: 1px solid #262c3a;
      font-variant-numeric: tabular-nums;
    }
  `;

  static properties = {
    zoom: { state: true },
    gridSize: { state: true },
    gridSnap: { state: true },
    angleSnap: { state: true },
    mouseX: { state: true },
    mouseY: { state: true },
    scaleLabel: { state: true },
    scaleWidth: { state: true },
    roomCount: { state: true },
    entityCount: { state: true },
    aestheticCount: { state: true },
  };

  constructor() {
    super();
    this._onStoreChange = () => this._sync();
    this._onMousePos = (e) => {
      const sf = store.getState().config.scale_factor ?? 1;
      this.mouseX = Math.round((e.detail?.x ?? 0) * sf);
      this.mouseY = Math.round((e.detail?.y ?? 0) * sf);
    };
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
    store.addEventListener('mousepos', this._onMousePos);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    store.removeEventListener('mousepos', this._onMousePos);
  }

  _sync() {
    const { ui, config } = store.getState();
    this.zoom = ui.zoom;
    this.gridSize = ui.grid?.size ?? 10;
    this.gridSnap = ui.grid?.snap ?? true;
    this.angleSnap = ui.angleSnap ?? 15;
    this.roomCount = config.rooms?.length || 0;
    this.entityCount = config.entities?.length || 0;
    this.aestheticCount = config.aesthetics?.length || 0;
    const sf = config.scale_factor ?? 1;
    this.mouseX = Math.round((ui.mousePos?.x ?? 0) * sf);
    this.mouseY = Math.round((ui.mousePos?.y ?? 0) * sf);
    this._updateScale(ui.zoom);
  }

  _updateScale(zoom) {
    const config = store.getState().config;
    const sf = config.scale_factor ?? 1;
    const targetPx = 76;
    const cmPerPx = (1 / zoom) * sf;
    const rawCm = targetPx * cmPerPx;
    const niceValues = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
    let best = niceValues[0];
    for (const v of niceValues) {
      if (Math.abs(v - rawCm) < Math.abs(best - rawCm)) best = v;
    }
    this.scaleWidth = Math.max(10, Math.round((best / (sf || 1)) * zoom));
    this.scaleLabel = best >= 100 ? `${best / 100}m` : `${best}cm`;
  }

  _getCanvas() {
    return this.getRootNode().querySelector('editor-canvas');
  }

  render() {
    return html`
      <div class="info">
        ${uiIcon('crosshair', 12)}
        <span class="label">X:</span>
        <span class="coord">${this.mouseX} cm</span>
        <span class="label">Z:</span>
        <span class="coord">${this.mouseY} cm</span>
      </div>

      <div class="sep"></div>

      <div class="scale-bar">
        <div class="scale-line" style="width:${this.scaleWidth}px"></div>
        <span class="value">${this.scaleLabel}</span>
      </div>

      <div class="sep"></div>

      <button class="bar-btn" @click="${() => this._getCanvas()?.zoomOut()}" title="${t('editor.status.zoomOut')}">${uiIcon('zoomOut', 12)}</button>
      <span class="value" style="min-width:38px; text-align:center;">${Math.round(this.zoom * 100)}%</span>
      <button class="bar-btn" @click="${() => this._getCanvas()?.zoomIn()}" title="${t('editor.status.zoomIn')}">${uiIcon('zoomIn', 12)}</button>

      <div class="sep"></div>

      <div class="info">
        ${uiIcon('grid', 12)}
        <select class="bar-select"
                .value="${String(this.gridSize)}"
                title="${t('editor.grid.sizeTip')}"
                @change="${(e) => store.setUI({ grid: { ...store.getState().ui.grid, size: parseInt(e.target.value, 10) || 10 } })}">
          <option value="5">5 cm</option>
          <option value="10">10 cm</option>
          <option value="20">20 cm</option>
          <option value="25">25 cm</option>
          <option value="50">50 cm</option>
        </select>
      </div>

      <button class="bar-btn ${this.gridSnap ? 'on' : ''}"
              @click="${() => store.setUI({ grid: { ...store.getState().ui.grid, snap: !this.gridSnap } })}"
              title="${t('editor.snap.toggleTip')}">
        ${uiIcon('snap', 11)} ${t('editor.snap.toggle')}
      </button>

      <select class="bar-select"
              .value="${String(this.angleSnap)}"
              title="${t('editor.angle.tip')}"
              @change="${(e) => store.setUI({ angleSnap: parseInt(e.target.value, 10) || 0 })}">
        <option value="0">${t('common.free')}</option>
        <option value="15">15°</option>
        <option value="45">45°</option>
        <option value="90">90°</option>
      </select>

      <div class="spacer"></div>

      <span class="stat-pill">${this.roomCount} ${t('editor.sidebar.rooms')} · ${this.entityCount} ${t('editor.sidebar.entities')} · ${this.aestheticCount} ${t('editor.selection.aesthetics')}</span>

      <button class="bar-btn" @click="${() => this._getCanvas()?.fitContent()}" title="${t('editor.status.fitTip')}">
        ${uiIcon('fit', 12)} ${t('editor.status.fit')}
      </button>
      <button class="bar-btn" @click="${() => this._getCanvas()?.recenterOrigin()}" title="${t('editor.status.recenterTip')}">
        ${uiIcon('recenter', 12)} ${t('editor.status.recenter')}
      </button>
    `;
  }
}

if (!customElements.get('editor-statusbar')) {
  customElements.define('editor-statusbar', EditorStatusbar);
}
