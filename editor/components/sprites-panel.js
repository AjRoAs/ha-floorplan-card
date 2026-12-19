import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';
import { AESTHETIC_TYPES } from '../../src/constants.js';
import { t } from '../../src/i18n/index.js';
import { uiIcon, entitySpriteSvg, furnitureSpriteSvg, ENTITY_COLORS } from '../utils/icons.js';

// 1×1 transparent GIF: suppresses the native drag snapshot
const EMPTY_DRAG_IMAGE = new Image();
EMPTY_DRAG_IMAGE.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const ENTITY_GROUPS = [
  { key: 'control',  ids: ['light', 'light_spot', 'light_strip', 'light_tube', 'light_lamp', 'climate', 'ac_wall', 'ac_portable', 'fan_ceiling', 'fan_pedestal', 'cover', 'auto_door', 'auto_gate', 'garage_door', 'switch', 'plug'] },
  { key: 'media',    ids: ['tv', 'tv_wall', 'projector', 'speaker', 'speaker_ceiling', 'media', 'vacuum', 'vacuum_dock'] },
  { key: 'security', ids: ['camera', 'alarm', 'lock', 'motion_sensor', 'door_sensor', 'sensor'] },
  { key: 'tech',     ids: ['access_point', 'desktop_pc', 'tablet', 'person', 'other'] },
];

const CATEGORIES = ['all', 'entities', 'media', 'living', 'bedroom', 'kitchen', 'bath', 'outdoor', 'decor'];

/**
 * Organized visual Sprite Catalog for the editor sidebar.
 * Groups smart-home entities & architectural furniture into clear visual sections
 * with illustrated sprites, search, click-to-arm ghost preview & direct drag-and-drop.
 */
export class SpritesPanel extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      background: #171a21;
      color: #cbd5e1;
      font-size: 11px;
      height: 100%;
    }
    .search-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px;
      background: #14171f;
      border-bottom: 1px solid #262c3a;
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

    .cats {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 7px 8px;
      border-bottom: 1px solid #242a38;
      background: #14171f;
    }
    .cat-pill {
      padding: 3px 8px;
      border-radius: 999px;
      background: #1f2430;
      border: 1px solid #2d3548;
      color: #94a3b8;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.12s;
    }
    .cat-pill:hover { color: #f8fafc; border-color: #475569; }
    .cat-pill.active {
      background: #2563eb;
      border-color: #3b82f6;
      color: #fff;
    }

    .grid-wrap {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      scrollbar-width: thin;
      scrollbar-color: #334155 transparent;
    }
    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #64748b;
      margin-bottom: 6px;
      padding-bottom: 3px;
      border-bottom: 1px solid #232938;
    }
    .section-count {
      font-size: 9px;
      color: #94a3b8;
      background: #1f2430;
      padding: 1px 6px;
      border-radius: 999px;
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
      gap: 4px;
      padding: 7px 4px;
      background: #1d222e;
      border: 1px solid #2a3142;
      border-radius: 8px;
      cursor: grab;
      transition: all 0.14s ease;
      text-align: center;
      user-select: none;
    }
    .sprite-card:hover {
      background: #262d3d;
      border-color: #475569;
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.32);
    }
    .sprite-card:active { cursor: grabbing; }
    .sprite-card.active {
      background: rgba(37, 99, 235, 0.25);
      border-color: #3b82f6;
      box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.45);
    }
    .sprite-thumb {
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sprite-name {
      font-size: 10px;
      font-weight: 500;
      color: #e2e8f0;
      line-height: 1.15;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sprite-dim {
      font-size: 9px;
      color: #64748b;
      font-variant-numeric: tabular-nums;
    }
    .hint {
      padding: 6px 8px;
      font-size: 10px;
      color: #64748b;
      background: #14171f;
      border-top: 1px solid #242a38;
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
    // The canvas draws a real-scale ghost instead of the browser's tile snapshot
    e.dataTransfer.setDragImage(EMPTY_DRAG_IMAGE, 0, 0);
    store.setActivePreset(kind, type);
  }

  _onDragEnd(e) {
    // Drop cancelled (Esc or released outside the canvas): disarm the placement tool
    if (e.dataTransfer.dropEffect === 'none') store.setUI({ activeTool: 'select', pendingPreset: null });
  }

  _buildSections() {
    const q = this._query.trim().toLowerCase();
    const sections = [];

    const includeEntities = this._category === 'all' || this._category === 'entities' || this._category === 'media';
    if (includeEntities) {
      for (const grp of ENTITY_GROUPS) {
        if (this._category === 'media' && grp.key !== 'media') continue;
        const items = grp.ids
          .map((id) => ({ kind: 'entity', id, label: t(`common.entityType.${id}`), color: ENTITY_COLORS[id] }))
          .filter((item) => !q || item.label.toLowerCase().includes(q) || item.id.includes(q));
        if (items.length) {
          sections.push({ title: t(`editor.sprites.sec.${grp.key}`), items });
        }
      }
    }

    const includeFurniture = this._category !== 'entities' && this._category !== 'media';
    if (includeFurniture) {
      const furnItems = AESTHETIC_TYPES
        .filter((a) => this._category === 'all' || a.category === this._category)
        .map((a) => ({
          kind: 'aesthetic',
          id: a.id,
          label: t(`aesthetic.type.${a.id}`),
          color: a.color,
          dim: `${a.w}×${a.d}`,
        }))
        .filter((item) => !q || item.label.toLowerCase().includes(q) || item.id.includes(q));

      if (furnItems.length) {
        const title = this._category === 'all'
          ? t('editor.sprites.sec.furniture')
          : t(`editor.sprites.cat.${this._category}`);
        sections.push({ title, items: furnItems });
      }
    }

    return sections;
  }

  render() {
    const sections = this._buildSections();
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
        ${sections.map((sec) => html`
          <div class="section">
            <div class="section-header">
              <span>${sec.title}</span>
              <span class="section-count">${sec.items.length}</span>
            </div>
            <div class="grid">
              ${sec.items.map((item) => {
                const isActive = this._pendingPreset?.kind === item.kind && this._pendingPreset?.type === item.id;
                return html`
                  <div class="sprite-card ${isActive ? 'active' : ''}"
                       draggable="true"
                       title="${item.label}${item.dim ? ` (${item.dim} cm)` : ''}"
                       @click="${() => this._armPreset(item.kind, item.id)}"
                       @dragstart="${(e) => this._onDragStart(e, item.kind, item.id)}"
                       @dragend="${(e) => this._onDragEnd(e)}">
                    <div class="sprite-thumb">
                      ${item.kind === 'entity'
                        ? entitySpriteSvg(item.id, 34)
                        : furnitureSpriteSvg(item.id, item.color, 34)}
                    </div>
                    <span class="sprite-name">${item.label}</span>
                    ${item.dim ? html`<span class="sprite-dim">${item.dim}</span>` : ''}
                  </div>
                `;
              })}
            </div>
          </div>
        `)}
      </div>

      <div class="hint">${t('editor.sprites.hint')}</div>
    `;
  }
}

if (!customElements.get('sprites-panel')) {
  customElements.define('sprites-panel', SpritesPanel);
}
