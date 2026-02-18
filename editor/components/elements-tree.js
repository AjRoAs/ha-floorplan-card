import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';

export class ElementsTree extends LitElement {
  static styles = css`
    :host { display: block; color: #d4d4d4; font-size: 12px; }
    .category {
      border-bottom: 1px solid #2a2a2a;
    }
    .category:last-child { border-bottom: none; }
    .cat-header {
      display: flex; align-items: center; gap: 6px;
      padding: 5px 10px; cursor: pointer; user-select: none;
      background: #222; font-size: 11px; font-weight: 600;
      text-transform: uppercase; letter-spacing: .05em; color: #888;
      transition: background 0.12s;
    }
    .cat-header:hover { background: #2a2a2a; }
    .chevron { font-size: 9px; transition: transform 0.15s; display: inline-block; }
    .chevron.open { transform: rotate(90deg); }
    .cat-count {
      margin-left: auto; background: #333; border-radius: 8px;
      padding: 1px 6px; font-size: 10px; color: #666;
    }
    .cat-icon { font-size: 13px; }
    .items { overflow: hidden; }
    .item {
      display: flex; align-items: center; gap: 6px;
      padding: 5px 10px 5px 24px; cursor: pointer;
      transition: background 0.1s; border-bottom: 1px solid #1e1e1e;
    }
    .item:last-child { border-bottom: none; }
    .item:hover { background: #2a2a2a; }
    .item.selected { background: #1e3a5f; color: #fff; }
    .item.selected:hover { background: #1e4270; }
    .item-icon { font-size: 11px; opacity: 0.6; flex-shrink: 0; }
    .item-label {
      flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .item-sub { font-size: 10px; color: #666; }
    .empty { padding: 6px 24px; color: #555; font-style: italic; }
  `;

  static properties = {
    config: { state: true },
    selection: { state: true },
    _open: { state: true }
  };

  constructor() {
    super();
    this._open = { rooms: true, doors: false, windows: false, entities: false };
    this._sync();
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config' || e.detail.type === 'ui') this._sync();
    });
  }

  _sync() {
    const s = store.getState();
    this.config = s.config;
    this.selection = s.ui.selection;
  }

  _toggle(key) {
    this._open = { ...this._open, [key]: !this._open[key] };
  }

  _select(item) {
    store.setUI({ selection: item, subSelection: null, editPoints: false });
    store.clearMultiSelection();
    store.clearMultiSubSelection();
  }

  _isSelected(item) {
    const s = this.selection;
    if (!s) return false;
    if (item.type === 'room') return s.type === 'room' && s.id === item.id;
    if (item.type === 'door') return s.type === 'door' && s.index === item.index;
    if (item.type === 'window') return s.type === 'window' && s.index === item.index;
    if (item.type === 'entity') return s.type === 'entity' && s.id === item.id;
    return false;
  }

  render() {
    const { rooms = [], doors = [], windows = [], entities = [] } = this.config || {};

    return html`
      <!-- ROOMS -->
      <div class="category">
        <div class="cat-header" @click="${() => this._toggle('rooms')}">
          <span class="chevron ${this._open.rooms ? 'open' : ''}">▶</span>
          <span class="cat-icon">🏠</span>
          <span>${t('editor.sidebar.rooms')}</span>
          <span class="cat-count">${rooms.length}</span>
        </div>
        ${this._open.rooms ? html`
          <div class="items">
            ${rooms.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : ''}
            ${rooms.map(r => html`
              <div class="item ${this._isSelected({type:'room', id:r.id}) ? 'selected' : ''}"
                   @click="${() => this._select({type:'room', id:r.id})}">
                <span class="item-icon">⬡</span>
                <span class="item-label">${r.name || r.id}</span>
                <span class="item-sub">${r.points?.length ?? 0}pts</span>
              </div>
            `)}
          </div>
        ` : ''}
      </div>

      <!-- DOORS -->
      <div class="category">
        <div class="cat-header" @click="${() => this._toggle('doors')}">
          <span class="chevron ${this._open.doors ? 'open' : ''}">▶</span>
          <span class="cat-icon">🚪</span>
          <span>${t('editor.sidebar.doors')}</span>
          <span class="cat-count">${doors.length}</span>
        </div>
        ${this._open.doors ? html`
          <div class="items">
            ${doors.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : ''}
            ${doors.map((d, i) => html`
              <div class="item ${this._isSelected({type:'door', index:i}) ? 'selected' : ''}"
                   @click="${() => this._select({type:'door', index:i})}">
                <span class="item-icon">▬</span>
                <span class="item-label">${d.label || `Door ${i + 1}`}</span>
                <span class="item-sub">${d.w || 90}cm</span>
              </div>
            `)}
          </div>
        ` : ''}
      </div>

      <!-- WINDOWS -->
      <div class="category">
        <div class="cat-header" @click="${() => this._toggle('windows')}">
          <span class="chevron ${this._open.windows ? 'open' : ''}">▶</span>
          <span class="cat-icon">🪟</span>
          <span>${t('editor.sidebar.windows')}</span>
          <span class="cat-count">${windows.length}</span>
        </div>
        ${this._open.windows ? html`
          <div class="items">
            ${windows.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : ''}
            ${windows.map((w, i) => html`
              <div class="item ${this._isSelected({type:'window', index:i}) ? 'selected' : ''}"
                   @click="${() => this._select({type:'window', index:i})}">
                <span class="item-icon">▭</span>
                <span class="item-label">${w.label || `Window ${i + 1}`}</span>
                <span class="item-sub">${w.w || 150}cm</span>
              </div>
            `)}
          </div>
        ` : ''}
      </div>

      <!-- ENTITIES -->
      <div class="category">
        <div class="cat-header" @click="${() => this._toggle('entities')}">
          <span class="chevron ${this._open.entities ? 'open' : ''}">▶</span>
          <span class="cat-icon">💡</span>
          <span>${t('editor.sidebar.entities')}</span>
          <span class="cat-count">${entities.length}</span>
        </div>
        ${this._open.entities ? html`
          <div class="items">
            ${entities.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : ''}
            ${entities.map((e, i) => html`
              <div class="item ${this._isSelected({type:'entity', id:e.entity_id}) ? 'selected' : ''}"
                   @click="${() => this._select({type:'entity', id:e.entity_id, index:i})}">
                <span class="item-icon">${{light:'☀',sensor:'📊',camera:'📷',switch:'⏻',other:'⬤'}[e.type] || '⬤'}</span>
                <span class="item-label">${e.entity_id}</span>
                <span class="item-sub">${e.type}</span>
              </div>
            `)}
          </div>
        ` : ''}
      </div>
    `;
  }
}
customElements.define('elements-tree', ElementsTree);
