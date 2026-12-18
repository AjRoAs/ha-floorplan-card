import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { AESTHETIC_TYPES } from '../../src/constants.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon, entityIcon, furnitureSpriteSvg, ENTITY_COLORS } from '../utils/icons.js';

const ENTITY_ITEMS = [
  { id: 'light',   color: ENTITY_COLORS.light },
  { id: 'climate', color: ENTITY_COLORS.climate },
  { id: 'cover',   color: ENTITY_COLORS.cover },
  { id: 'sensor',  color: ENTITY_COLORS.sensor },
  { id: 'camera',  color: ENTITY_COLORS.camera },
  { id: 'switch',  color: ENTITY_COLORS.switch },
  { id: 'other',   color: ENTITY_COLORS.other },
];

const CATEGORIES = ['all', 'entities', 'living', 'bedroom', 'kitchen', 'bath', 'outdoor', 'decor'];

/**
 * Interactive visual Sprite Catalog panel for the sidebar.
 * Supports click-to-arm (with live ghost preview on canvas) AND direct drag-and-drop onto rooms.
 */
export class SpritesPanel extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      background: #1c1c1c;
      color: #d4d4d4;
      font-size: 11px;
      height: 100%;
    }
    .search-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      background: #222;
      border-bottom: 1px solid #2b2b2b;
    }
    .search-icon { color: #666; display: flex; flex-shrink: 0; }
    .search-input {
      flex: 1;
      background: #181818;
      border: 1px solid #333;
      border-radius: 4px;
      color: #e2e8f0;
      padding: 4px 7px;
      font-size: 11px;
      outline: none;
    }
    .search-input:focus { border-color: #3b82f6; }

    .cats {
      display: flex;
      flex-wrap: wrap;
      gap: 3px;
      padding: 6px 8px;
      border-bottom: 1px solid #272727;
      background: #1f1f1f;
    }
    .cat-pill {
      padding: 3px 7px;
      border-radius: 10px;
      background: #282828;
      border: 1px solid #333;
      color: #999;
      font-size: 10px;
      cursor: pointer;
      transition: all 0.12s;
    }
    .cat-pill:hover { color: #ddd; border-color: #444; }
    .cat-pill.active {
      background: #1d4ed8;
      border-color: #3b82f6;
      color: #fff;
      font-weight: 600;
    }

    .grid-wrap {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
      scrollbar-width: thin;
      scrollbar-color: #3a3a3a transparent;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(74px, 1fr));
      gap: 6px;
    }
    .sprite-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      padding: 6px 4px;
      background: #242424;
      border: 1px solid #303030;
      border-radius: 6px;
      cursor: grab;
      transition: all 0.14s;
      text-align: center;
      user-select: none;
    }
    .sprite-card:hover {
      background: #2d2d2d;
      border-color: #4b5563;
      transform: translateY(-1px);
    }
    .sprite-card:active { cursor: grabbing; }
    .sprite-card.active {
      background: #1e3a5f;
      border-color: #3b82f6;
      box-shadow: 0 0 0 1px rgba(59,130,246,0.4);
    }
    .sprite-thumb {
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .entity-badge {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: #1e293b;
      border: 2px solid var(--ec, #9ca3af);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 5px rgba(0,0,0,0.4);
    }
    .sprite-name {
      font-size: 10px;
      color: #d4d4d4;
      line-height: 1.15;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sprite-dim {
      font-size: 9px;
      color: #666;
      font-variant-numeric: tabular-nums;
    }
    .hint {
      padding: 5px 8px;
      font-size: 10px;
      color: #666;
      background: #181818;
      border-top: 1px solid #262626;
      text-align: center;
    }
  `;

  static properties = {
    _category: { state: true },
    _query: { state: true },
    _pendingPreset: { state: true },
  };

  constructor() {
    super();
    this._category = 'all';
    this._query = '';
    this._pendingPreset = store.getState().ui.pendingPreset || null;
    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui') {
        this._pendingPreset = store.getState().ui.pendingPreset || null;
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
  }

  _armPreset(kind, type) {
    const cur = this._pendingPreset;
    if (cur && cur.kind === kind && cur.type === type) {
      store.setActiveTool('select');
    } else {
      store.setActivePreset(kind, type);
    }
  }

  _onDragStart(e, kind, type) {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('application/x-floorplan-sprite', JSON.stringify({ kind, type }));
  }

  _filteredEntries() {
    const q = this._query.trim().toLowerCase();
    const out = [];

    if (this._category === 'all' || this._category === 'entities') {
      for (const ent of ENTITY_ITEMS) {
        const label = t(`common.entityType.${ent.id}`);
        if (!q || label.toLowerCase().includes(q) || ent.id.includes(q)) {
          out.push({ kind: 'entity', id: ent.id, label, color: ent.color });
        }
      }
    }

    if (this._category !== 'entities') {
      for (const item of AESTHETIC_TYPES) {
        if (this._category !== 'all' && item.category !== this._category) continue;
        const label = t(`aesthetic.type.${item.id}`);
        if (!q || label.toLowerCase().includes(q) || item.id.includes(q)) {
          out.push({
            kind: 'aesthetic',
            id: item.id,
            label,
            color: item.color,
            dim: `${item.w}×${item.d}`,
          });
        }
      }
    }
    return out;
  }

  render() {
    const entries = this._filteredEntries();
    return html`
      <div class="search-bar">
        <span class="search-icon">${uiIcon('search', 13)}</span>
        <input class="search-input"
               type="search"
               .value="${this._query}"
               placeholder="${t('editor.sprites.search')}"
               @input="${(e) => { this._query = e.target.value; }}" />
      </div>

      <div class="cats">
        ${CATEGORIES.map((cat) => html`
          <button class="cat-pill ${this._category === cat ? 'active' : ''}"
                  @click="${() => { this._category = cat; }}">
            ${t(`editor.sprites.cat.${cat}`)}
          </button>
        `)}
      </div>

      <div class="grid-wrap">
        <div class="grid">
          ${entries.map((item) => {
            const isActive = this._pendingPreset?.kind === item.kind && this._pendingPreset?.type === item.id;
            return html`
              <div class="sprite-card ${isActive ? 'active' : ''}"
                   draggable="true"
                   title="${item.label}${item.dim ? ` (${item.dim} cm)` : ''}"
                   @click="${() => this._armPreset(item.kind, item.id)}"
                   @dragstart="${(e) => this._onDragStart(e, item.kind, item.id)}">
                <div class="sprite-thumb">
                  ${item.kind === 'entity'
                    ? html`<span class="entity-badge" style="--ec:${item.color}">${entityIcon(item.id, 15, item.color)}</span>`
                    : furnitureSpriteSvg(item.id, item.color, 34)}
                </div>
                <span class="sprite-name">${item.label}</span>
                ${item.dim ? html`<span class="sprite-dim">${item.dim}</span>` : ''}
              </div>
            `;
          })}
        </div>
      </div>

      <div class="hint">${t('editor.sprites.hint')}</div>
    `;
  }
}

if (!customElements.get('sprites-panel')) {
  customElements.define('sprites-panel', SpritesPanel);
}
