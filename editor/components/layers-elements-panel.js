import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { DOOR_WIDTH, WINDOW_WIDTH } from '../constants.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon, entityIcon, furnitureSpriteSvg } from '../utils/icons.js';

/**
 * Full-height Studio Layers & Elements Explorer:
 *  - Live search filter across all rooms, openings, entities & furniture
 *  - Layer visibility (eye), lock, and active selection layer indicator
 *  - Double-click any item (or click Focus) to zoom & center on canvas
 *  - Hover quick actions (Focus, Duplicate, Delete)
 *  - Cyan link badge on decorative elements linked to a Home Assistant entity
 */
export class LayersElementsPanel extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #171a21;
      color: #cbd5e1;
      font-size: 12px;
      overflow: hidden;
    }

    .search-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px;
      background: #14171f;
      border-bottom: 1px solid #262c3a;
      flex-shrink: 0;
    }
    .search-icon { color: #64748b; display: flex; flex-shrink: 0; }
    .search-input {
      flex: 1;
      background: #0f1218;
      border: 1px solid #2b3344;
      border-radius: 6px;
      color: #f1f5f9;
      padding: 5px 8px;
      font-size: 11.5px;
      outline: none;
    }
    .search-input:focus { border-color: #3b82f6; }

    .tree {
      flex: 1;
      overflow-y: auto;
      scrollbar-width: thin;
      scrollbar-color: #334155 transparent;
    }
    .tree::-webkit-scrollbar { width: 5px; }
    .tree::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }

    .layer-row {
      display: flex;
      align-items: center;
      height: 34px;
      background: #1c202a;
      border-bottom: 1px solid #242a38;
      position: relative;
      transition: background 0.12s;
    }
    .layer-row:hover { background: #222836; }
    .layer-row.active { background: #1c3152; }
    .layer-row.active:hover { background: #223b63; }
    .layer-row.hidden .layer-label { opacity: 0.35; }
    .layer-row.active::before {
      content: '';
      position: absolute;
      left: 0; top: 0; bottom: 0;
      width: 3px;
      background: #3b82f6;
    }

    .layer-eye, .layer-lock {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      background: transparent;
      cursor: pointer;
      padding: 0;
      border: none;
      color: #64748b;
      transition: color 0.12s;
    }
    .layer-eye { width: 30px; border-right: 1px solid #262d3d; }
    .layer-lock { width: 28px; border-left: 1px solid #262d3d; }
    .layer-eye:hover, .layer-lock:hover { color: #e2e8f0; }
    .layer-row.hidden .layer-eye { color: #3f4859; }
    .layer-row.locked .layer-lock { color: #f59e0b; }

    .layer-accent { flex-shrink: 0; width: 3px; height: 100%; }

    .layer-chevron {
      flex-shrink: 0;
      width: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: #64748b;
      font-size: 9px;
      user-select: none;
    }
    .layer-chevron:hover { color: #e2e8f0; }
    .layer-chevron .chv { display: inline-block; transition: transform 0.15s; }
    .layer-chevron.open .chv { transform: rotate(90deg); }
    .layer-chevron.no-items { visibility: hidden; }

    .layer-label {
      flex: 1;
      padding: 0 4px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #94a3b8;
      cursor: pointer;
      user-select: none;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .layer-row.active .layer-label { color: #e0f2fe; }
    .layer-count {
      flex-shrink: 0;
      font-size: 10px;
      color: #94a3b8;
      padding: 1px 6px;
      background: #12151c;
      border-radius: 999px;
      margin-right: 6px;
      font-variant-numeric: tabular-nums;
    }

    .items { background: #14171f; }
    .item {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px 6px 22px;
      cursor: pointer;
      border-bottom: 1px solid #1c202a;
      transition: background 0.1s;
    }
    .item:last-child { border-bottom: none; }
    .item:hover { background: #1f2533; }
    .item.selected { background: rgba(37, 99, 235, 0.28); color: #ffffff; }
    .item.selected:hover { background: rgba(37, 99, 235, 0.36); }
    .item.multi-selected { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }

    .item-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      flex-shrink: 0;
    }
    .room-swatch {
      width: 11px;
      height: 11px;
      border-radius: 3px;
      border: 1px solid rgba(255, 255, 255, 0.28);
      flex-shrink: 0;
    }
    .item-label {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 12px;
    }
    .item-link {
      color: #38bdf8;
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }
    .item-sub {
      font-size: 10px;
      color: #64748b;
      flex-shrink: 0;
      font-variant-numeric: tabular-nums;
    }
    .item.selected .item-sub { color: #93c5fd; }

    .item-actions {
      display: none;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }
    .item:hover .item-actions,
    .item.selected .item-actions { display: inline-flex; }
    .item:hover .item-sub,
    .item.selected .item-sub { display: none; }

    .act-btn {
      width: 20px;
      height: 20px;
      border: none;
      border-radius: 4px;
      background: transparent;
      color: #94a3b8;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .act-btn:hover { background: rgba(255, 255, 255, 0.12); color: #fff; }
    .act-btn.danger:hover { background: rgba(239, 68, 68, 0.22); color: #f87171; }

    .empty { padding: 8px 22px; color: #475569; font-style: italic; font-size: 11px; }
  `;

  static properties = {
    selectionLayer:  { state: true },
    layerVisibility: { state: true },
    layerLocked:     { state: true },
    config:          { state: true },
    selection:       { state: true },
    multiSelection:  { state: true },
    _open:           { state: true },
    _query:          { state: true },
  };

  constructor() {
    super();
    this._open = { structure: true, openings: true, entities: true, aesthetics: true };
    this._query = '';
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
    const { ui, config } = store.getState();
    this.selectionLayer  = ui.selectionLayer  || 'structure';
    this.layerVisibility = ui.layerVisibility || { structure: true, openings: true, entities: true, aesthetics: true };
    this.layerLocked     = ui.layerLocked     || { structure: false, openings: false, entities: false, aesthetics: false };
    this.config          = config;
    this.selection       = ui.selection;
    this.multiSelection  = ui.multiSelection || [];

    // Auto-expand the layer containing the active selection
    if (ui.selection?.type) {
      const layerKey = ui.selection.type === 'room' ? 'structure'
        : (ui.selection.type === 'door' || ui.selection.type === 'window') ? 'openings'
        : ui.selection.type === 'entity' ? 'entities'
        : ui.selection.type === 'aesthetic' ? 'aesthetics'
        : null;
      if (layerKey && !this._open[layerKey]) {
        this._open = { ...this._open, [layerKey]: true };
      }
    }
  }

  _toggleLayer(key) { this._open = { ...this._open, [key]: !this._open[key] }; }
  _activateLayer(key) { store.setUI({ selectionLayer: key }); }
  _toggleVis(e, key) {
    e.stopPropagation();
    const v = store.getState().ui.layerVisibility || {};
    store.setUI({ layerVisibility: { ...v, [key]: !(v[key] !== false) } });
  }
  _toggleLock(e, key) {
    e.stopPropagation();
    const l = store.getState().ui.layerLocked || {};
    store.setUI({ layerLocked: { ...l, [key]: !l[key] } });
  }
  _select(e, item) {
    const additive = e.ctrlKey || e.shiftKey || e.metaKey;
    if (additive) {
      store.toggleMultiSelection?.(item);
      store.setUI({ selection: item });
    } else {
      store.setUI({ selection: item, subSelection: null, editPoints: false });
      store.clearMultiSelection?.();
      store.clearMultiSubSelection?.();
    }
  }
  _focusItem(e, item) {
    e?.stopPropagation();
    store.setUI({ selection: item, subSelection: null, editPoints: false });
    document.dispatchEvent(new CustomEvent('editor-focus-item', { detail: item }));
  }
  _duplicateItem(e, item) {
    e.stopPropagation();
    store.duplicateMultiSelection([item]);
  }
  _deleteItem(e, item) {
    e.stopPropagation();
    store.setUI({ selection: item, multiSelection: [] });
    store.pushHistory();
    store.deleteSelection();
  }

  _isSelected(item) {
    const s = this.selection;
    if (!s) return false;
    if (item.type === 'room')      return s.type === 'room'      && s.id    === item.id;
    if (item.type === 'door')      return s.type === 'door'      && s.index === item.index;
    if (item.type === 'window')    return s.type === 'window'    && s.index === item.index;
    if (item.type === 'entity')    return s.type === 'entity'    && s.id    === item.id;
    if (item.type === 'aesthetic') return s.type === 'aesthetic' && s.id    === item.id;
    return false;
  }
  _isInMultiSelection(item) {
    const multi = this.multiSelection || [];
    if (item.type === 'room')      return multi.some((s) => s.type === 'room'      && s.id    === item.id);
    if (item.type === 'door')      return multi.some((s) => s.type === 'door'      && s.index === item.index);
    if (item.type === 'window')    return multi.some((s) => s.type === 'window'    && s.index === item.index);
    if (item.type === 'entity')    return multi.some((s) => s.type === 'entity'    && s.id    === item.id);
    if (item.type === 'aesthetic') return multi.some((s) => s.type === 'aesthetic' && s.id    === item.id);
    return false;
  }

  _renderItemActions(item) {
    return html`
      <span class="item-actions">
        <button class="act-btn" title="${t('editor.layers.focus')}" @click="${(e) => this._focusItem(e, item)}">
          ${uiIcon('recenter', 12)}
        </button>
        <button class="act-btn" title="${t('editor.multi.duplicate')}" @click="${(e) => this._duplicateItem(e, item)}">
          ${uiIcon('duplicate', 12)}
        </button>
        <button class="act-btn danger" title="${t('editor.props.delete')}" @click="${(e) => this._deleteItem(e, item)}">
          ${uiIcon('trash', 12)}
        </button>
      </span>
    `;
  }

  _renderLayerRow(key, label, color, items) {
    const isVisible = this.layerVisibility[key] !== false;
    const isLocked  = this.layerLocked[key] === true;
    const isActive  = this.selectionLayer === key;
    const isOpen    = this._open[key] || !!this._query.trim();
    const hasItems  = items.length > 0;

    const cls = ['layer-row', isActive ? 'active' : '', !isVisible ? 'hidden' : '', isLocked ? 'locked' : ''].filter(Boolean).join(' ');
    const chvCls = ['layer-chevron', isOpen ? 'open' : '', !hasItems ? 'no-items' : ''].filter(Boolean).join(' ');

    return html`
      <div class="${cls}">
        <button class="layer-eye" @click="${(e) => this._toggleVis(e, key)}" title="${isVisible ? t('common.visible') : t('common.hidden')}">
          ${uiIcon(isVisible ? 'eye' : 'eyeOff', 14)}
        </button>
        <div class="layer-accent" style="background:${color}"></div>
        <div class="${chvCls}" @click="${() => this._toggleLayer(key)}">
          <span class="chv">▶</span>
        </div>
        <div class="layer-label" @click="${() => this._activateLayer(key)}">${label}</div>
        ${items.length > 0 ? html`<span class="layer-count">${items.length}</span>` : ''}
        <button class="layer-lock" @click="${(e) => this._toggleLock(e, key)}" title="${isLocked ? t('common.locked') : t('common.unlocked')}">
          ${uiIcon(isLocked ? 'lock' : 'unlock', 13)}
        </button>
      </div>
    `;
  }

  render() {
    const q = this._query.trim().toLowerCase();
    const matches = (str) => !q || (str || '').toLowerCase().includes(q);
    const cfg = this.config || {};
    const rooms = (cfg.rooms || []).filter((r) => matches(r.name) || matches(r.id));
    const doors = (cfg.doors || []).map((d, i) => ({ d, i })).filter(({ i }) => matches(`${t('editor.props.door')} ${i + 1}`) || matches('door'));
    const windows = (cfg.windows || []).map((w, i) => ({ w, i })).filter(({ i }) => matches(`${t('editor.props.window')} ${i + 1}`) || matches('window'));
    const entities = (cfg.entities || []).map((e, i) => ({ e, i })).filter(({ e }) => matches(e.name_override) || matches(e.entity_id) || matches(e.type));
    const aesthetics = (cfg.aesthetics || []).filter((a) => matches(a.name) || matches(a.id) || matches(a.type) || matches(a.entity_id));

    const openingsItems = [
      ...doors.map(({ d, i }) => ({ type: 'door', index: i, label: `${t('editor.props.door')} ${i + 1}`, sub: `${d.w || DOOR_WIDTH}cm`, icon: 'door' })),
      ...windows.map(({ w, i }) => ({ type: 'window', index: i, label: `${t('editor.props.window')} ${i + 1}`, sub: `${w.w || WINDOW_WIDTH}cm`, icon: 'window' })),
    ];

    const openAll = !!q;

    return html`
      <div class="search-bar">
        <span class="search-icon">${uiIcon('search', 13)}</span>
        <input class="search-input"
               type="search"
               .value="${this._query}"
               placeholder="${t('editor.layers.search')}"
               @input="${(e) => { this._query = e.target.value; }}" />
      </div>

      <div class="tree">
        ${this._renderLayerRow('structure', t('editor.selection.structure'), '#f97316', rooms)}
        ${openAll || this._open.structure ? html`
          <div class="items">
            ${rooms.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : rooms.map((r) => {
              const itemRef = { type: 'room', id: r.id };
              const isSel   = this._isSelected(itemRef);
              const isMulti = !isSel && this._isInMultiSelection(itemRef);
              return html`
                <div class="item ${isSel ? 'selected' : isMulti ? 'multi-selected' : ''}"
                     @click="${(e) => this._select(e, itemRef)}"
                     @dblclick="${(e) => this._focusItem(e, itemRef)}">
                  <span class="room-swatch" style="background:${r.color || '#cbd5e1'}"></span>
                  <span class="item-label">${r.name || r.id}</span>
                  <span class="item-sub">${r.points?.length ?? 0}pts</span>
                  ${this._renderItemActions(itemRef)}
                </div>`;
            })}
          </div>
        ` : ''}

        ${this._renderLayerRow('openings', t('editor.selection.openings'), '#38bdf8', openingsItems)}
        ${openAll || this._open.openings ? html`
          <div class="items">
            ${openingsItems.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : openingsItems.map((item) => {
              const isSel   = this._isSelected(item);
              const isMulti = !isSel && this._isInMultiSelection(item);
              return html`
                <div class="item ${isSel ? 'selected' : isMulti ? 'multi-selected' : ''}"
                     @click="${(e) => this._select(e, item)}"
                     @dblclick="${(e) => this._focusItem(e, item)}">
                  <span class="item-icon" style="color:${item.icon === 'door' ? '#f59e0b' : '#38bdf8'}">${uiIcon(item.icon, 13)}</span>
                  <span class="item-label">${item.label}</span>
                  <span class="item-sub">${item.sub}</span>
                  ${this._renderItemActions(item)}
                </div>`;
            })}
          </div>
        ` : ''}

        ${this._renderLayerRow('entities', t('editor.selection.entities'), '#4ade80', entities)}
        ${openAll || this._open.entities ? html`
          <div class="items">
            ${entities.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : entities.map(({ e, i }) => {
              const itemRef = { type: 'entity', id: e.entity_id, index: i };
              const isSel   = this._isSelected(itemRef);
              const isMulti = !isSel && this._isInMultiSelection(itemRef);
              return html`
                <div class="item ${isSel ? 'selected' : isMulti ? 'multi-selected' : ''}"
                     @click="${(ev) => this._select(ev, itemRef)}"
                     @dblclick="${(ev) => this._focusItem(ev, itemRef)}">
                  <span class="item-icon">${entityIcon(e.type || 'other', 14)}</span>
                  <span class="item-label">${e.name_override || e.entity_id}</span>
                  <span class="item-sub">${t(`common.entityType.${e.type || 'other'}`)}</span>
                  ${this._renderItemActions(itemRef)}
                </div>`;
            })}
          </div>
        ` : ''}

        ${this._renderLayerRow('aesthetics', t('editor.selection.aesthetics'), '#a78bfa', aesthetics)}
        ${openAll || this._open.aesthetics ? html`
          <div class="items">
            ${aesthetics.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : aesthetics.map((a) => {
              const itemRef = { type: 'aesthetic', id: a.id };
              const isSel   = this._isSelected(itemRef);
              const isMulti = !isSel && this._isInMultiSelection(itemRef);
              return html`
                <div class="item ${isSel ? 'selected' : isMulti ? 'multi-selected' : ''}"
                     @click="${(ev) => this._select(ev, itemRef)}"
                     @dblclick="${(ev) => this._focusItem(ev, itemRef)}">
                  <span class="item-icon">${furnitureSpriteSvg(a.type || 'custom', a.color || '#a78bfa', 16)}</span>
                  <span class="item-label">${a.name || t(`aesthetic.type.${a.type || 'custom'}`)}</span>
                  ${a.entity_id ? html`<span class="item-link" title="${a.entity_id}">${uiIcon('link', 12)}</span>` : ''}
                  <span class="item-sub">${a.w || 100}×${a.d || 100}</span>
                  ${this._renderItemActions(itemRef)}
                </div>`;
            })}
          </div>
        ` : ''}
      </div>
    `;
  }
}

if (!customElements.get('layers-elements-panel')) {
  customElements.define('layers-elements-panel', LayersElementsPanel);
}
