import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon } from '../utils/icons.js';

export class EditorStatusbar extends LitElement {
  static styles = css`
    :host {
      display: flex;
      align-items: center;
      padding: 0 8px;
      background: #1e1e1e;
      border-top: 1px solid #333;
      font-size: 11px;
      color: #888;
      gap: 4px;
      height: 100%;
      user-select: none;
    }
    .info { display: flex; gap: 4px; align-items: center; }
    .label { color: #555; }
    .value { color: #aaa; font-variant-numeric: tabular-nums; min-width: 40px; }
    .coord { color: #aaa; font-variant-numeric: tabular-nums; min-width: 90px; }
    .sep { width: 1px; height: 16px; background: #333; margin: 0 6px; }
    .spacer { flex: 1; }
    .bar-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: none;
      border: 1px solid transparent;
      color: #888;
      padding: 2px 6px;
      cursor: pointer;
      border-radius: 3px;
      font-size: 11px;
      line-height: 1;
    }
    .bar-btn:hover { background: rgba(255,255,255,0.08); color: #ccc; border-color: #444; }
    .scale-bar {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .scale-line {
      height: 2px;
      background: #888;
      border-left: 1px solid #888;
      border-right: 1px solid #888;
      position: relative;
    }
    .scale-line::before, .scale-line::after {
      content: '';
      position: absolute;
      width: 1px;
      height: 6px;
      background: #888;
      top: -2px;
    }
    .scale-line::before { left: 0; }
    .scale-line::after { right: 0; }
  `;

  static properties = {
    zoom: { state: true },
    gridSize: { state: true },
    mouseX: { state: true },
    mouseY: { state: true },
    scaleLabel: { state: true },
    scaleWidth: { state: true }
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
    this.gridSize = ui.grid.size;
    const sf = config.scale_factor ?? 1;
    this.mouseX = Math.round((ui.mousePos?.x ?? 0) * sf);
    this.mouseY = Math.round((ui.mousePos?.y ?? 0) * sf);
    this._updateScale(ui.zoom);
  }

  _updateScale(zoom) {
    const config = store.getState().config;
    const sf = config.scale_factor ?? 1;
    const targetPx = 80;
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
    // editor-canvas is a sibling inside editor-app's shadow root, so it isn't
    // reachable via document.querySelector (which only sees the light DOM).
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

      <div class="info">
        <span class="label">Zoom:</span>
        <span class="value">${Math.round(this.zoom * 100)}%</span>
      </div>
      <button class="bar-btn" @click="${() => this._getCanvas()?.zoomOut()}" title="${t('editor.status.zoomOut')}">${uiIcon('zoomOut', 13)}</button>
      <button class="bar-btn" @click="${() => this._getCanvas()?.zoomIn()}" title="${t('editor.status.zoomIn')}">${uiIcon('zoomIn', 13)}</button>

      <div class="sep"></div>

      <div class="info">
        ${uiIcon('grid', 12)}
        <span class="label">Grid:</span>
        <span class="value">${this.gridSize}cm</span>
      </div>

      <div class="spacer"></div>

      <button class="bar-btn" @click="${() => this._getCanvas()?.fitContent()}" title="${t('editor.status.fitTip')}">${uiIcon('fit', 12)} ${t('editor.status.fit')}</button>
      <button class="bar-btn" @click="${() => this._getCanvas()?.recenterOrigin()}" title="${t('editor.status.recenterTip')}">${uiIcon('recenter', 12)} ${t('editor.status.recenter')}</button>
    `;
  }
}
customElements.define('editor-statusbar', EditorStatusbar);
