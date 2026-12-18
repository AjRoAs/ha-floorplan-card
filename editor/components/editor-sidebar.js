import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon } from '../utils/icons.js';
import './properties-panel.js';

/**
 * Dedicated Right Studio Inspector (100% full height for Properties).
 * Shows a contextual header badge for the active selection (or Project settings)
 * and quick focus / clear-selection actions.
 */
export class EditorSidebar extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      background: #171a21;
      border-left: 1px solid #262c3a;
      overflow: hidden;
      min-height: 0;
      height: 100%;
    }

    .insp-header {
      display: flex;
      align-items: center;
      gap: 8px;
      height: 40px;
      padding: 0 12px;
      background: #14171f;
      border-bottom: 1px solid #262c3a;
      flex-shrink: 0;
      user-select: none;
    }

    .insp-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: rgba(59, 130, 246, 0.16);
      color: #60a5fa;
      flex-shrink: 0;
    }

    .insp-titles {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .insp-title {
      font-size: 12px;
      font-weight: 700;
      color: #f1f5f9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .insp-sub {
      font-size: 10px;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .insp-btn {
      width: 24px;
      height: 24px;
      border: none;
      border-radius: 5px;
      background: transparent;
      color: #94a3b8;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .insp-btn:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }

    .insp-body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      scrollbar-width: thin;
      scrollbar-color: #334155 transparent;
    }
    .insp-body::-webkit-scrollbar { width: 5px; }
    .insp-body::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
  `;

  static properties = {
    _selection: { state: true },
    _multiCount: { state: true },
  };

  constructor() {
    super();
    this._selection = null;
    this._multiCount = 0;
    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui' && e.detail.mousePos !== undefined) return;
      this._sync();
    };
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
  }

  _sync() {
    const ui = store.getState().ui;
    this._selection = ui.selection || null;
    this._multiCount = ui.multiSelection?.length || 0;
  }

  _headerInfo() {
    if (this._multiCount > 1) {
      return {
        icon: 'layers',
        title: `${this._multiCount} ${t('editor.multi.selected')}`,
        sub: t('editor.sidebar.properties'),
      };
    }
    const sel = this._selection;
    if (!sel) {
      return {
        icon: 'sliders',
        title: t('editor.props.project'),
        sub: t('editor.sidebar.properties'),
      };
    }
    const cfg = store.getState().config;
    if (sel.type === 'room') {
      const r = cfg.rooms?.find((rm) => rm.id === sel.id);
      return { icon: 'room', title: r?.name || sel.id, sub: t('editor.props.room') };
    }
    if (sel.type === 'door') {
      return { icon: 'door', title: `${t('editor.props.door')} ${(sel.index ?? 0) + 1}`, sub: t('editor.selection.openings') };
    }
    if (sel.type === 'window') {
      return { icon: 'window', title: `${t('editor.props.window')} ${(sel.index ?? 0) + 1}`, sub: t('editor.selection.openings') };
    }
    if (sel.type === 'entity') {
      const e = cfg.entities?.[sel.index] || cfg.entities?.find((en) => en.entity_id === sel.id);
      return { icon: 'entity', title: e?.name_override || e?.entity_id || sel.id, sub: t('editor.props.entity') };
    }
    if (sel.type === 'aesthetic') {
      const a = cfg.aesthetics?.find((it) => it.id === sel.id);
      return { icon: 'furniture', title: a?.name || t(`aesthetic.type.${a?.type || 'custom'}`), sub: t('editor.props.aesthetic') };
    }
    return { icon: 'sliders', title: t('editor.sidebar.properties'), sub: '' };
  }

  render() {
    const info = this._headerInfo();
    const hasSel = !!this._selection || this._multiCount > 0;
    return html`
      <div class="insp-header">
        <span class="insp-icon">${uiIcon(info.icon, 14)}</span>
        <div class="insp-titles">
          <span class="insp-title">${info.title}</span>
          <span class="insp-sub">${info.sub}</span>
        </div>
        ${this._selection ? html`
          <button class="insp-btn"
                  title="${t('editor.layers.focus')}"
                  @click="${() => document.dispatchEvent(new CustomEvent('editor-focus-item', { detail: this._selection }))}">
            ${uiIcon('recenter', 13)}
          </button>
        ` : ''}
        ${hasSel ? html`
          <button class="insp-btn"
                  title="Esc"
                  @click="${() => store.setUI({ selection: null, subSelection: null, multiSelection: [], editPoints: false })}">
            ${uiIcon('close', 13)}
          </button>
        ` : ''}
      </div>
      <div class="insp-body">
        <properties-panel></properties-panel>
      </div>
    `;
  }
}

if (!customElements.get('editor-sidebar')) {
  customElements.define('editor-sidebar', EditorSidebar);
}
