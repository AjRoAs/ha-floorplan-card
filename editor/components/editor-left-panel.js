import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon } from '../utils/icons.js';
import './sprites-panel.js';
import './layers-elements-panel.js';

/**
 * Dedicated full-height Left Studio Drawer housing:
 *  - Catalog (Smart Entities + Architectural Furniture sprites)
 *  - Layers & Elements Explorer (with search, visibility/lock, focus & quick actions)
 */
export class EditorLeftPanel extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #171a21;
      border-right: 1px solid #262c3a;
      overflow: hidden;
      min-height: 0;
    }

    .tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      padding: 6px 8px;
      gap: 4px;
      background: #14171f;
      border-bottom: 1px solid #262c3a;
      flex-shrink: 0;
    }

    .tab-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 7px;
      border: 1px solid transparent;
      background: transparent;
      color: #94a3b8;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .tab-btn:hover {
      background: #1e2330;
      color: #e2e8f0;
    }
    .tab-btn.active {
      background: #232a3a;
      border-color: #364157;
      color: #f8fafc;
    }

    .badge {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.14);
      color: #94a3b8;
      font-variant-numeric: tabular-nums;
    }
    .tab-btn.active .badge {
      background: rgba(59, 130, 246, 0.25);
      color: #93c5fd;
    }

    .body {
      flex: 1;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .body > * {
      flex: 1;
      min-height: 0;
    }
  `;

  static properties = {
    _tab: { state: true },
    _elementCount: { state: true },
  };

  constructor() {
    super();
    this._tab = 'catalog';
    this._elementCount = 0;
    this._onStoreChange = (e) => {
      if (e.detail?.type === 'config') this._syncCount();
    };
    this._syncCount();
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
  }

  _syncCount() {
    const c = store.getState().config || {};
    this._elementCount =
      (c.rooms?.length || 0) +
      (c.doors?.length || 0) +
      (c.windows?.length || 0) +
      (c.entities?.length || 0) +
      (c.aesthetics?.length || 0);
  }

  render() {
    return html`
      <div class="tabs">
        <button class="tab-btn ${this._tab === 'catalog' ? 'active' : ''}"
                @click="${() => { this._tab = 'catalog'; }}">
          ${uiIcon('sprites', 14)}
          <span>${t('editor.sidebar.sprites')}</span>
        </button>
        <button class="tab-btn ${this._tab === 'layers' ? 'active' : ''}"
                @click="${() => { this._tab = 'layers'; }}">
          ${uiIcon('layers', 14)}
          <span>${t('editor.sidebar.layersElements')}</span>
          ${this._elementCount > 0 ? html`<span class="badge">${this._elementCount}</span>` : ''}
        </button>
      </div>
      <div class="body">
        ${this._tab === 'catalog'
          ? html`<sprites-panel></sprites-panel>`
          : html`<layers-elements-panel></layers-elements-panel>`}
      </div>
    `;
  }
}

if (!customElements.get('editor-left-panel')) {
  customElements.define('editor-left-panel', EditorLeftPanel);
}
