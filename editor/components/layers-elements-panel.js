import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { DOOR_WIDTH, WINDOW_WIDTH } from '../constants.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon, entityIcon, furnitureSpriteSvg } from '../utils/icons.js';

/**
 * Unified layers + elements panel:
 *   Structure  → rooms
 *   Openings   → doors + windows
 *   Entities   → entities
 *   Aesthetics → aesthetics (furniture / decorative items)
 */
export class LayersElementsPanel extends LitElement {
  static styles = css`
    :host { display: block; background: #1c1c1c; color: #d4d4d4; font-size: 12px; }

    .layer-row {
      display: flex; align-items: center; height: 34px;
      border-bottom: 1px solid #242424; position: relative;
      transition: background 0.12s;
    }
    .layer-row:hover { background: #252525; }
    .layer-row.active { background: #1e3a5f; }
    .layer-row.active:hover { background: #1e4270; }
    .layer-row.hidden .layer-label { opacity: 0.35; }
    .layer-row.active::before {
      content: ''; position: absolute; left: 0; top: 0; bottom: 0;
      width: 2px; background: #3b82f6;
    }

    .layer-eye, .layer-lock {
      flex-shrink: 0; display: flex; align-items: center; justify-content: center;
      height: 100%; background: transparent; cursor: pointer; padding: 0;
      border: none; color: #555; transition: color 0.12s;
    }
    .layer-eye { width: 30px; border-right: 1px solid #2a2a2a; }
    .layer-lock { width: 28px; border-left: 1px solid #2a2a2a; }
    .layer-eye:hover, .layer-lock:hover { color: #aaa; }
    .layer-row.hidden .layer-eye { color: #3a3a3a; }
    .layer-row.locked .layer-lock { color: #f59e0b; }

    .layer-accent { flex-shrink: 0; width: 3px; height: 100%; }

    .layer-chevron {
      flex-shrink: 0; width: 20px; display: flex; align-items: center;
      justify-content: center; cursor: pointer; color: #444; font-size: 9px;
      user-select: none; transition: color 0.12s;
    }
    .layer-chevron:hover { color: #888; }
    .layer-chevron .chv { display: inline-block; transition: transform 0.15s; }
    .layer-chevron.open .chv { transform: rotate(90deg); }
    .layer-chevron.no-items { visibility: hidden; }

    .layer-label {
      flex: 1; padding: 0 4px; font-size: 11px; font-weight: 700;
      text-transform: uppercase; letter-spacing: .05em; color: #888;
      cursor: pointer; user-select: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .layer-row.active .layer-label { color: #cde; }
    .layer-count {
      flex-shrink: 0; font-size: 10px; color: #555; padding: 0 6px;
      background: #252525; border-radius: 8px; margin-right: 4px;
    }

    .items { background: #181818; }
    .item {
      display: flex; align-items: center; gap: 6px;
      padding: 5px 8px 5px 26px; cursor: pointer;
      border-bottom: 1px solid #1e1e1e; transition: background 0.1s;
    }
    .item:last-child { border-bottom: none; }
    .item:hover { background: #222; }
    .item.selected { background: #1e3a5f; color: #fff; }
    .item.selected:hover { background: #1e4270; }
    .item.multi-selected { background: #3a2e0a; color: #f59e0b; }
    .item.multi-selected:hover { background: #4a3a0e; }
    .item-icon { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; flex-shrink: 0; }
    .room-swatch { width: 10px; height: 10px; border-radius: 2px; border: 1px solid rgba(255,255,255,0.28); flex-shrink: 0; }
    .item-label { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
    .item-sub { font-size: 10px; color: #555; flex-shrink: 0; }
    .item.selected .item-sub { color: #7ba4d4; }
    .item.multi-selected .item-sub { color: #d97706; }
    .empty { padding: 5px 26px; color: #444; font-style: italic; font-size: 11px; }
  `;

  static properties = {
    selectionLayer:  { state: true },
    layerVisibility: { state: true },
    layerLocked:     { state: true },
    config:          { state: true },
    selection:       { state: true },
    multiSelection:  { state: true },
    _open:           { state: true },
  };

  constructor() {
    super();
    this._open = { structure: true, openings: false, entities: false, aesthetics: false };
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

  get _eyeOn()  { return html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`; }
  get _eyeOff() { return html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`; }
  get _lockOn() { return html`<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`; }
  get _lockOff(){ return html`<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`; }

  _renderLayerRow(key, label, color, items) {
    const isVisible = this.layerVisibility[key] !== false;
    const isLocked  = this.layerLocked[key] === true;
    const isActive  = this.selectionLayer === key;
    const isOpen    = this._open[key];
    const hasItems  = items.length > 0;

    const cls = ['layer-row', isActive ? 'active' : '', !isVisible ? 'hidden' : '', isLocked ? 'locked' : ''].filter(Boolean).join(' ');
    const chvCls = ['layer-chevron', isOpen ? 'open' : '', !hasItems ? 'no-items' : ''].filter(Boolean).join(' ');

    return html`
      <div class="${cls}">
        <button class="layer-eye" @click="${(e) => this._toggleVis(e, key)}">
          ${isVisible ? this._eyeOn : this._eyeOff}
        </button>
        <div class="layer-accent" style="background:${color}"></div>
        <div class="${chvCls}" @click="${() => this._toggleLayer(key)}">
          <span class="chv">▶</span>
        </div>
        <div class="layer-label" @click="${() => this._activateLayer(key)}">${label}</div>
        ${items.length > 0 ? html`<span class="layer-count">${items.length}</span>` : ''}
        <button class="layer-lock" @click="${(e) => this._toggleLock(e, key)}">
          ${isLocked ? this._lockOn : this._lockOff}
        </button>
      </div>
    `;
  }

  render() {
    const cfg = this.config || {};
    const rooms      = cfg.rooms      || [];
    const doors      = cfg.doors      || [];
    const windows    = cfg.windows    || [];
    const entities   = cfg.entities   || [];
    const aesthetics = cfg.aesthetics || [];

    const openingsItems = [
      ...doors.map((d, i)   => ({ type: 'door',   index: i, label: `${t('editor.props.door')} ${i + 1}`,   sub: `${d.w || DOOR_WIDTH}cm`,   icon: 'door' })),
      ...windows.map((w, i) => ({ type: 'window', index: i, label: `${t('editor.props.window')} ${i + 1}`, sub: `${w.w || WINDOW_WIDTH}cm`, icon: 'window' })),
    ];

    return html`
      ${this._renderLayerRow('structure', t('editor.selection.structure'), '#e07b54', rooms)}
      ${this._open.structure ? html`
        <div class="items">
          ${rooms.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : rooms.map((r) => {
            const itemRef = { type: 'room', id: r.id };
            const isSel   = this._isSelected(itemRef);
            const isMulti = !isSel && this._isInMultiSelection(itemRef);
            return html`
              <div class="item ${isSel ? 'selected' : isMulti ? 'multi-selected' : ''}"
                   @click="${(e) => this._select(e, itemRef)}">
                <span class="room-swatch" style="background:${r.color || '#cbd5e1'}"></span>
                <span class="item-label">${r.name || r.id}</span>
                <span class="item-sub">${r.points?.length ?? 0}pts</span>
              </div>`;
          })}
        </div>
      ` : ''}

      ${this._renderLayerRow('openings', t('editor.selection.openings'), '#60a5fa', openingsItems)}
      ${this._open.openings ? html`
        <div class="items">
          ${openingsItems.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : openingsItems.map((item) => {
            const isSel   = this._isSelected(item);
            const isMulti = !isSel && this._isInMultiSelection(item);
            return html`
              <div class="item ${isSel ? 'selected' : isMulti ? 'multi-selected' : ''}"
                   @click="${(e) => this._select(e, item)}">
                <span class="item-icon" style="color:${item.icon === 'door' ? '#d97706' : '#38bdf8'}">${uiIcon(item.icon, 13)}</span>
                <span class="item-label">${item.label}</span>
                <span class="item-sub">${item.sub}</span>
              </div>`;
          })}
        </div>
      ` : ''}

      ${this._renderLayerRow('entities', t('editor.selection.entities'), '#4ade80', entities)}
      ${this._open.entities ? html`
        <div class="items">
          ${entities.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : entities.map((e, i) => {
            const itemRef = { type: 'entity', id: e.entity_id, index: i };
            const isSel   = this._isSelected(itemRef);
            const isMulti = !isSel && this._isInMultiSelection(itemRef);
            return html`
              <div class="item ${isSel ? 'selected' : isMulti ? 'multi-selected' : ''}"
                   @click="${(ev) => this._select(ev, itemRef)}">
                <span class="item-icon">${entityIcon(e.type || 'other', 13)}</span>
                <span class="item-label">${e.name_override || e.entity_id}</span>
                <span class="item-sub">${t(`common.entityType.${e.type || 'other'}`)}</span>
              </div>`;
          })}
        </div>
      ` : ''}

      ${this._renderLayerRow('aesthetics', t('editor.selection.aesthetics'), '#a78bfa', aesthetics)}
      ${this._open.aesthetics ? html`
        <div class="items">
          ${aesthetics.length === 0 ? html`<div class="empty">${t('editor.sidebar.noElements')}</div>` : aesthetics.map((a) => {
            const itemRef = { type: 'aesthetic', id: a.id };
            const isSel   = this._isSelected(itemRef);
            const isMulti = !isSel && this._isInMultiSelection(itemRef);
            return html`
              <div class="item ${isSel ? 'selected' : isMulti ? 'multi-selected' : ''}"
                   @click="${(ev) => this._select(ev, itemRef)}">
                <span class="item-icon">${furnitureSpriteSvg(a.type || 'custom', a.color || '#a78bfa', 16)}</span>
                <span class="item-label">${a.name || t(`aesthetic.type.${a.type || 'custom'}`)}</span>
                <span class="item-sub">${a.w || 100}×${a.d || 100}</span>
              </div>`;
          })}
        </div>
      ` : ''}
    `;
  }
}

if (!customElements.get('layers-elements-panel')) {
  customElements.define('layers-elements-panel', LayersElementsPanel);
}
