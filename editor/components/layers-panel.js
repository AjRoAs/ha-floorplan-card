import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';

export class LayersPanel extends LitElement {
  static styles = css`
    :host { display: block; background: #1c1c1c; }
    .layer-row {
      display: flex; align-items: center; height: 36px;
      border-bottom: 1px solid #242424; cursor: pointer;
      transition: background 0.12s; position: relative;
    }
    .layer-row:last-child { border-bottom: none; }
    .layer-row:hover { background: #292929; }
    .layer-row.active { background: #1e3a5f; }
    .layer-row.active:hover { background: #1e4270; }
    .layer-row.hidden .layer-label { opacity: 0.35; }
    .layer-row.active::before {
      content: ''; position: absolute; left: 0; top: 0; bottom: 0;
      width: 2px; background: #3b82f6;
    }
    .layer-eye {
      flex: 0 0 30px; display: flex; align-items: center; justify-content: center;
      height: 100%; color: #666; border-right: 1px solid #2e2e2e;
      background: transparent; border-top: none; border-bottom: none; border-left: none;
      cursor: pointer; padding: 0; transition: color 0.12s;
    }
    .layer-eye:hover { color: #aaa; }
    .layer-row.hidden .layer-eye { color: #444; }
    .layer-accent { flex: 0 0 3px; height: 100%; }
    .layer-label {
      flex: 1; padding: 0 8px; font-size: 12px; color: #d4d4d4;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; user-select: none;
    }
    .layer-row.active .layer-label { color: #fff; font-weight: 600; }
    .layer-lock {
      flex: 0 0 28px; display: flex; align-items: center; justify-content: center;
      height: 100%; color: #444; border-left: 1px solid #2e2e2e;
      background: transparent; border-top: none; border-bottom: none; border-right: none;
      cursor: pointer; padding: 0; transition: color 0.12s;
    }
    .layer-lock:hover { color: #aaa; }
    .layer-row.locked .layer-lock { color: #f59e0b; }
  `;

  static properties = {
    selectionLayer: { state: true },
    layerVisibility: { state: true },
    layerLocked: { state: true }
  };

  constructor() {
    super();
    this._sync();
    store.addEventListener('change', (e) => {
      if (e.detail?.type === 'ui' && e.detail.mousePos !== undefined) return;
      this._sync();
    });
  }

  _sync() {
    const ui = store.getState().ui;
    this.selectionLayer = ui.selectionLayer || 'structure';
    this.layerVisibility = ui.layerVisibility || { structure: true, openings: true, entities: true, aesthetics: true };
    this.layerLocked = ui.layerLocked || { structure: false, openings: false, entities: false, aesthetics: true };
  }

  render() {
    const LAYERS = [
      { key: 'structure',  label: t('editor.selection.structure'),  color: '#e07b54' },
      { key: 'openings',   label: t('editor.selection.openings'),   color: '#60a5fa' },
      { key: 'entities',   label: t('editor.selection.entities'),   color: '#4ade80' },
      { key: 'aesthetics', label: t('editor.selection.aesthetics'), color: '#a78bfa' },
    ];
    const vis = this.layerVisibility || {};
    const lock = this.layerLocked || {};

    const eyeOn = html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    const eyeOff = html`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
    const lockClosed = html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
    const lockOpen = html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;

    return html`${LAYERS.map(layer => {
      const isVisible = vis[layer.key] !== false;
      const isLocked  = lock[layer.key] === true;
      const isActive  = this.selectionLayer === layer.key;
      const cls = ['layer-row', isActive ? 'active' : '', !isVisible ? 'hidden' : '', isLocked ? 'locked' : ''].filter(Boolean).join(' ');
      return html`
        <div class="${cls}" @click="${() => store.setUI({ selectionLayer: layer.key })}">
          <button class="layer-eye" title="${t('editor.layers.visibleTip')}"
                  @click="${(e) => { e.stopPropagation(); const v = store.getState().ui.layerVisibility||{}; store.setUI({ layerVisibility: {...v, [layer.key]: !isVisible} }); }}">
            ${isVisible ? eyeOn : eyeOff}
          </button>
          <div class="layer-accent" style="background:${layer.color}"></div>
          <div class="layer-label">${layer.label}</div>
          <button class="layer-lock" title="${t('editor.layers.lockTip')}"
                  @click="${(e) => { e.stopPropagation(); const l = store.getState().ui.layerLocked||{}; store.setUI({ layerLocked: {...l, [layer.key]: !isLocked} }); }}">
            ${isLocked ? lockClosed : lockOpen}
          </button>
        </div>
      `;
    })}`;
  }
}
customElements.define('layers-panel', LayersPanel);
