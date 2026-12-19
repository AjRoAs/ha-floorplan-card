import { LitElement, html, css } from 'lit';
import { attachNumberScrub } from '../utils/number-scrub.js';
import { store } from '../state/editor-store.js';
import { t } from '../../src/i18n/index.js';
import { DOOR_TYPES, WINDOW_TYPES, AESTHETIC_TYPES, FLOOR_MATERIALS } from '../../src/constants.js';
import { FLOOR_DEFAULTS, WINDOW_ELEVATION } from '../constants.js';
import { recalculateOpenWalls } from '../utils/geometry.js';
import { uiIcon, entitySpriteSvg, furnitureSpriteSvg } from '../utils/icons.js';
import { doorThumb, windowThumb } from '../utils/type-thumbnails.js';
import './sprite-select.js';

const ENTITY_TYPE_OPTIONS = [
  'light', 'climate', 'ac_wall', 'ac_portable', 'fan', 'fan_ceiling', 'fan_pedestal',
  'cover', 'auto_door', 'auto_gate', 'garage_door', 'tv', 'speaker', 'speaker_ceiling', 'media',
  'vacuum', 'vacuum_dock', 'projector', 'sensor', 'motion_sensor', 'door_sensor', 'camera', 'alarm', 'lock',
  'access_point', 'desktop_pc', 'tablet', 'person', 'plug', 'switch', 'other',
];
const LIGHT_TYPE_OPTIONS = ['bulb', 'spot', 'strip', 'tube', 'lamp'];
import {
  getHass, onHassChange, listEntities, inferEntityType, listAreas, areaPopulateCandidates, openingCandidates,
} from '../ha/hass-context.js';
import { matchRoomsToAreas, placeAreaEntities, roomsAtPoint } from '../ha/wizard.js';

function parseSafeInt(raw, fallback = 0, min = -Infinity, max = Infinity) {
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function parseSafeFloat(raw, fallback = 0, min = -Infinity, max = Infinity) {
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export class PropertiesPanel extends LitElement {
  static styles = css`
    :host {
      display: block; padding: 12px; color: #e2e8f0; overflow-y: auto;
      scrollbar-width: thin; scrollbar-color: #334155 transparent;
    }
    :host::-webkit-scrollbar { width: 5px; }
    :host::-webkit-scrollbar-track { background: transparent; }
    :host::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
    .section {
      margin-bottom: 12px;
      background: #1b202b;
      border: 1px solid #283042;
      border-radius: 10px;
      padding: 12px;
    }
    .section-title {
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #64748b;
      margin-bottom: 10px;
      font-weight: 700;
    }
    .field { margin-bottom: 10px; }
    .field:last-child { margin-bottom: 0; }
    label { display: block; font-size: 11px; color: #94a3b8; margin-bottom: 4px; font-weight: 500; }
    /* Drag the label of a numeric field to scrub its value */
    .field:has(> input[type="number"]) > label { cursor: ew-resize; user-select: none; touch-action: none; }
    input, select {
      width: 100%;
      padding: 7px 9px;
      background: #11151d;
      border: 1px solid #2e3748;
      border-radius: 6px;
      color: #f1f5f9;
      font-size: 12.5px;
      box-sizing: border-box;
      transition: border-color 0.14s;
    }
    input:focus, select:focus { outline: none; border-color: #3b82f6; }
    .ha-btn {
      width: 100%; padding: 7px 9px; margin-top: 6px; border-radius: 6px; cursor: pointer;
      background: #0f2a3d; border: 1px solid #1e4a66; color: #7dd3fc; font-size: 12px; text-align: left;
    }
    .ha-btn:hover:not([disabled]) { border-color: #38bdf8; }
    .ha-btn[disabled] { opacity: 0.45; cursor: default; }
    .ha-hint { font-size: 11px; color: #64748b; margin-top: 4px; }
    .readonly-value { padding: 7px 9px; background: #141821; border: 1px solid #262e3e; border-radius: 6px; color: #94a3b8; font-size: 12.5px; }
    .delete-btn {
      width: 100%;
      padding: 9px;
      background: rgba(220, 38, 38, 0.16);
      border: 1px solid rgba(239, 68, 68, 0.45);
      border-radius: 8px;
      color: #fca5a5;
      cursor: pointer;
      font-size: 12.5px;
      font-weight: 600;
      margin-top: 10px;
      transition: all 0.14s;
    }
    .delete-btn:hover { background: #dc2626; border-color: #ef4444; color: #fff; }
    .action-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      padding: 7px 10px;
      background: #232a3a;
      border: 1px solid #334155;
      border-radius: 7px;
      color: #e2e8f0;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .action-btn:hover { background: #2e384e; border-color: #475569; color: #fff; }
    .rot-pills {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px;
      margin-top: 6px;
    }
    .rot-pill {
      padding: 4px 0;
      background: #141821;
      border: 1px solid #2e3748;
      border-radius: 5px;
      color: #94a3b8;
      font-size: 10.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .rot-pill:hover { background: #2563eb; border-color: #3b82f6; color: #fff; }
    .align-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 4px;
      margin-bottom: 10px;
    }
    .align-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 30px;
      background: #141821;
      border: 1px solid #2e3748;
      border-radius: 6px;
      color: #cbd5e1;
      cursor: pointer;
    }
    .align-btn:hover { background: #2563eb; border-color: #3b82f6; color: #fff; }
    .color-input { width: 54px; height: 32px; padding: 2px; cursor: pointer; }
    .points-grid { display: grid; grid-template-columns: auto 1fr 1fr; gap: 6px 8px; align-items: center; margin-top: 8px; }
    .points-grid .col-label { font-size: 10.5px; color: #64748b; }
    .point-input { width: 100%; padding: 5px 7px; font-size: 12px; }
    .row-2col { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .hint { font-size: 11px; color: #64748b; margin-top: 4px; }
    .wall-info { padding: 8px 10px; background: #141821; border: 1px solid #283042; border-radius: 7px; margin-top: 6px; cursor: pointer; transition: background 0.15s; }
    .wall-info:hover { background: #232a3a; }
    .wall-info.active { background: #1e3a5f; border-color: #3b82f6; }
    .wall-info-row { display: flex; justify-content: space-between; font-size: 11.5px; color: #cbd5e1; margin: 2px 0; }
    .wall-info-label { color: #64748b; }
    .sub-panel { background: #162032; border: 1px solid #2d4466; border-radius: 8px; padding: 10px; margin-bottom: 12px; }
    .sub-title { font-size: 10.5px; text-transform: uppercase; color: #60a5fa; margin-bottom: 8px; font-weight: 700; }
  `;

  static properties = {
    selection: { state: true },
    multiSelection: { state: true },
    subSelection: { state: true },
    multiSubSelection: { state: true },
    config: { state: true },
    editPoints: { state: true },
    bgImage: { state: true },
    currentFloorIndex: { state: true },
    floors: { state: true }
  };

  constructor() {
    super();
    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui' && e.detail.mousePos !== undefined) return;
      this._sync();
    };
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    store.addEventListener('change', this._onStoreChange);
    // One undo step per scrub gesture
    this._detachScrub = attachNumberScrub(this.renderRoot, {
      onStart: () => store.beginTransaction(),
      onEnd: () => store.endTransaction(),
    });
    // hass changes on every state update; only registry changes affect the pickers
    this._offHass = onHassChange(() => {
      const h = getHass();
      const regs = [h?.entities, h?.areas, h?.devices];
      if (this._hassRegs && regs.every((r, i) => r === this._hassRegs[i])) return;
      this._hassRegs = regs;
      this._haEntities = null;
      this.requestUpdate();
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    store.removeEventListener('change', this._onStoreChange);
    this._detachScrub?.();
    this._offHass?.();
  }

  /** Real HA entities (embedded mode), memoized until the registries change. */
  get haEntities() {
    if (!getHass()) return [];
    this._haEntities ??= listEntities(getHass());
    return this._haEntities;
  }

  renderLinkAreasButton() {
    const hass = getHass();
    if (!hass) return '';
    const matches = matchRoomsToAreas(this.config.rooms || [], listAreas(hass));
    const n = Object.keys(matches).length;
    return html`
      <button class="ha-btn" ?disabled="${n === 0}"
              @click="${() => store.setConfig({
                rooms: this.config.rooms.map(r => (matches[r.id] ? { ...r, area_id: matches[r.id] } : r)),
              })}">
        ${t('editor.ha.linkAreas', { count: n })}
      </button>
      <div class="ha-hint">${t('editor.ha.linkAreasHint')}</div>
    `;
  }

  renderRoomHaSection(room) {
    const hass = getHass();
    if (!hass) return '';
    const areas = listAreas(hass);
    const candidates = room.area_id ? areaPopulateCandidates(hass, room.area_id, this.haEntities) : [];
    const existingIds = new Set(store.getFloors().flatMap(f => f.entities || [])
      .concat(this.config.entities || []).map(e => e.entity_id));
    const missing = candidates.filter(c => !existingIds.has(c.entity_id));
    return html`
      <div class="section">
        <div class="section-title">Home Assistant</div>
        <div class="field">
          <label>${t('editor.ha.area')}</label>
          <select .value="${room.area_id || ''}"
                  @change="${e => this.updateRoom(room.id, { area_id: e.target.value || undefined })}">
            <option value="">${t('editor.ha.noArea')}</option>
            ${areas.map(a => html`<option value="${a.area_id}">${a.name}</option>`)}
          </select>
        </div>
        <button class="ha-btn" ?disabled="${missing.length === 0}"
                @click="${() => {
                  const roomEntities = this.config.entities.filter(e => e.room === room.id);
                  const added = placeAreaEntities(room, roomEntities, missing, existingIds);
                  store.setConfig({ entities: [...this.config.entities, ...added] });
                }}">
          ${t('editor.ha.addAreaEntities', { count: missing.length })}
        </button>
        ${room.area_id ? '' : html`<div class="ha-hint">${t('editor.ha.areaHint')}</div>`}
      </div>
    `;
  }

  renderOpeningSuggestions(kind, item, update) {
    const hass = getHass();
    if (!hass) return '';
    const linked = new Set(item.entities || []);
    const areaIds = roomsAtPoint(this.config.rooms || [], item.x, item.z).map(r => r.area_id);
    const suggestions = openingCandidates(hass, areaIds, kind, this.haEntities).filter(c => !linked.has(c.entity_id));
    if (!suggestions.length) return '';
    return html`
      <div class="ha-hint">${t('editor.ha.suggested')}</div>
      ${suggestions.map(c => html`
        <button class="ha-btn" @click="${() => update({ entities: [...(item.entities || []), c.entity_id] })}">
          + ${c.name} <span style="opacity:.6">(${c.entity_id})</span>
        </button>`)}
    `;
  }

  renderEntityDatalist() {
    const list = this.haEntities;
    if (!list.length) return '';
    return html`<datalist id="ha-entities">
      ${list.map(e => html`<option value="${e.entity_id}">${e.area_name ? `${e.area_name} · ` : ''}${e.name}</option>`)}
    </datalist>`;
  }

  _sync() {
    const state = store.getState();
    this.selection = state.ui.selection;
    this.multiSelection = state.ui.multiSelection || [];
    this.subSelection = state.ui.subSelection;
    this.multiSubSelection = state.ui.multiSubSelection || [];
    this.config = state.config;
    this.editPoints = state.ui.editPoints;
    this.bgImage = state.ui.backgroundImage;
    this.currentFloorIndex = state.ui.currentFloorIndex ?? 0;
    this.floors = state.config.floors || [];
  }

  shouldUpdate(changedProperties) {
    return changedProperties.has('selection') || changedProperties.has('multiSelection')
      || changedProperties.has('subSelection')
      || changedProperties.has('multiSubSelection')
      || changedProperties.has('config') || changedProperties.has('editPoints')
      || changedProperties.has('bgImage') || changedProperties.has('floors')
      || changedProperties.has('currentFloorIndex');
  }

  render() {
    if (this.multiSelection?.length > 1) return html`${this.renderMultiSelection()}`;
    if (!this.selection) return html`${this.renderGlobalConfig()}`;
    switch (this.selection.type) {
      case 'room': return html`${this.renderRoomProperties()}`;
      case 'door': return html`${this.renderDoorProperties()}`;
      case 'window': return html`${this.renderWindowProperties()}`;
      case 'entity': return html`${this.renderEntityProperties()}`;
      case 'aesthetic': return html`${this.renderAestheticProperties()}`;
      default: return html`${this.renderGlobalConfig()}`;
    }
  }

  renderMultiSelection() {
    const count = this.multiSelection.length;
    return html`
      <div class="section">
        <div class="section-title">${count} ${t('editor.multi.selected')}</div>
        <label>${t('editor.align.title')}</label>
        <div class="align-grid">
          <button class="align-btn" title="${t('editor.align.left')}" @click="${() => store.alignMultiSelection('left')}">${uiIcon('alignLeft', 15)}</button>
          <button class="align-btn" title="${t('editor.align.centerX')}" @click="${() => store.alignMultiSelection('centerX')}">${uiIcon('alignCenterH', 15)}</button>
          <button class="align-btn" title="${t('editor.align.right')}" @click="${() => store.alignMultiSelection('right')}">${uiIcon('alignRight', 15)}</button>
          <button class="align-btn" title="${t('editor.align.top')}" @click="${() => store.alignMultiSelection('top')}">${uiIcon('alignTop', 15)}</button>
          <button class="align-btn" title="${t('editor.align.centerY')}" @click="${() => store.alignMultiSelection('centerY')}">${uiIcon('alignCenterV', 15)}</button>
          <button class="align-btn" title="${t('editor.align.bottom')}" @click="${() => store.alignMultiSelection('bottom')}">${uiIcon('alignBottom', 15)}</button>
        </div>
        <div class="row-2col">
          <button class="action-btn" @click="${() => store.rotateSelection(-90)}">${uiIcon('rotateLeft', 13)} -90°</button>
          <button class="action-btn" @click="${() => store.rotateSelection(90)}">${uiIcon('rotateRight', 13)} +90°</button>
        </div>
        <div style="margin-top:8px;">
          <button class="action-btn" style="width:100%" @click="${() => store.duplicateMultiSelection()}">
            ${uiIcon('duplicate', 13)} ${t('editor.multi.duplicate')} (${count})
          </button>
        </div>
      </div>
      <button class="delete-btn" @click="${() => { store.pushHistory(); store.deleteMultiSelection(); }}">
        ${t('editor.props.delete')} (${count})
      </button>
    `;
  }

  renderGlobalConfig() {
    const bg = this.bgImage || {};
    return html`
      <div class="section">
        <div class="section-title">${t('editor.props.globalConfig')}</div>
        <div class="field">
          <label>${t('editor.props.title')}</label>
          <input .value="${this.config.title || ''}" @change="${e => this.updateConfig({ title: e.target.value })}" />
        </div>
        <div class="field">
          <label>${t('editor.props.northOffset')}</label>
          <input type="number" .value="${this.config.north_offset || 0}" @change="${e => this.updateConfig({ north_offset: parseSafeInt(e.target.value, this.config.north_offset || 0, -360, 360) })}" />
        </div>
        <div class="field">
          <label>${t('editor.props.defaultView')}</label>
          <select .value="${this.config.default_view || ''}" @change="${e => this.updateConfig({ default_view: e.target.value || undefined })}">
            <option value="">${t('editor.props.defaultViewAuto')}</option>
            <option value="2d">2D</option>
            <option value="3d">3D</option>
            <option value="pixel">${t('card.view.pixel')}</option>
          </select>
        </div>
        ${this.renderLinkAreasButton()}
      </div>

      ${this.floors.length > 1 ? html`
        <div class="section">
          <div class="section-title">${t('editor.props.floor')}: ${this.floors[this.currentFloorIndex]?.name || `${t('editor.props.floor')} ${this.currentFloorIndex}`}</div>
          <div class="field">
            <label>${t('common.name')}</label>
            <input .value="${this.floors[this.currentFloorIndex]?.name || ''}"
                   @change="${e => store.setFloorProperties(this.currentFloorIndex, { name: e.target.value })}" />
          </div>
          <div class="row-2col">
            <div class="field">
              <label>${t('editor.props.elevation')}</label>
              <input type="number" .value="${this.floors[this.currentFloorIndex]?.elevation ?? 0}"
                     @change="${e => store.setFloorProperties(this.currentFloorIndex, { elevation: parseInt(e.target.value) || 0 })}" />
            </div>
            <div class="field">
              <label>${t('editor.props.heightCm')}</label>
              <input type="number" .value="${this.floors[this.currentFloorIndex]?.height ?? FLOOR_DEFAULTS.FLOOR_HEIGHT}"
                     @change="${e => store.setFloorProperties(this.currentFloorIndex, { height: parseSafeInt(e.target.value, FLOOR_DEFAULTS.FLOOR_HEIGHT, 100, 1000) })}" />
            </div>
          </div>
        </div>
      ` : ''}

      ${bg.url ? html`
        <div class="section">
          <div class="section-title">${t('editor.props.bgImage')}</div>
          <div class="field">
            <label>${t('common.opacity')}</label>
            <input type="range" min="0" max="100" step="5"
                   style="width:100%;accent-color:#4A90D9"
                   .value="${Math.round((bg.opacity ?? 0.3) * 100)}"
                   @input="${e => store.setBackgroundImage({ opacity: parseInt(e.target.value) / 100 })}" />
            <div class="hint">${Math.round((bg.opacity ?? 0.3) * 100)}%</div>
          </div>
          <div class="field">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
              <input type="checkbox" .checked="${bg.visible !== false}"
                     @change="${() => store.setBackgroundImage({ visible: !bg.visible })}"
                     style="width:auto" />
              <span>${t('common.visible')}</span>
            </label>
          </div>
          <div class="field">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
              <input type="checkbox" .checked="${bg.locked !== false}"
                     @change="${() => store.setBackgroundImage({ locked: !bg.locked })}"
                     style="width:auto" />
              <span>${t('common.locked')}</span>
            </label>
            <div class="hint">${bg.locked ? t('editor.props.bgLockedHint') : t('editor.props.bgUnlockedHint')}</div>
          </div>
          <div class="row-2col">
            <div class="field">
              <label>${t('editor.props.xCm')}</label>
              <input type="number" .value="${bg.x ?? 0}"
                     @change="${e => store.setBackgroundImage({ x: parseSafeInt(e.target.value, bg.x ?? 0) })}" />
            </div>
            <div class="field">
              <label>${t('editor.props.zCm')}</label>
              <input type="number" .value="${bg.y ?? 0}"
                     @change="${e => store.setBackgroundImage({ y: parseSafeInt(e.target.value, bg.y ?? 0) })}" />
            </div>
          </div>
          <div class="row-2col">
            <div class="field">
              <label>${t('common.scale')}</label>
              <input type="number" step="0.01" min="0.01"
                     .value="${(bg.scaleX ?? 1).toFixed(2)}"
                     @change="${e => { const s = parseFloat(e.target.value) || 1; store.setBackgroundImage({ scaleX: s, scaleY: s }); }}" />
            </div>
            <div class="field">
              <label>${t('editor.props.rotDeg')}</label>
              <input type="number" step="1" .value="${bg.rotation ?? 0}"
                     @change="${e => store.setBackgroundImage({ rotation: parseInt(e.target.value) || 0 })}" />
            </div>
          </div>
        </div>
      ` : ''}
    `;
  }

  renderRoomProperties() {
    const room = this.config.rooms.find(r => r.id === this.selection.id);
    if (!room) return this.renderGlobalConfig();

    const xs = room.points.map(p => p[0]);
    const zs = room.points.map(p => p[1]);
    const widthCm = Math.max(...xs) - Math.min(...xs);
    const depthCm = Math.max(...zs) - Math.min(...zs);

    return html`
      ${this.multiSubSelection.length > 0 ? this._renderMultiSubPanel() : ''}
      ${this.editPoints && this.subSelection ? this._renderSubPanel(room) : ''}

      ${this.renderRoomHaSection(room)}
      <div class="section">
        <div class="section-title">${t('editor.props.room')}</div>
        <div class="field"><label>${t('editor.props.roomId')}</label><div class="readonly-value">${room.id}</div></div>
        ${this.floors.length > 1 ? html`
          <div class="field">
            <label>${t('editor.props.floor')}</label>
            <select .value="${this.currentFloorIndex}"
                    @change="${e => this._moveRoomToFloor(room.id, parseInt(e.target.value))}">
              ${this.floors.map((f, i) => html`
                <option value="${i}">${f.name || `${t('editor.props.floor')} ${i}`}</option>
              `)}
            </select>
            <div class="hint">${t('editor.props.moveFloorHint')}</div>
          </div>
        ` : ''}
        <div class="field">
          <label>${t('common.name')}</label>
          <input .value="${room.name}" @change="${e => this.updateRoom(room.id, { name: e.target.value })}" />
        </div>
        <div class="row-2col">
          <div class="field">
            <label>${t('common.color')}</label>
            <input type="color" class="color-input" .value="${room.color}" @change="${e => this.updateRoom(room.id, { color: e.target.value })}" />
          </div>
          <div class="field">
            <label>${t('editor.props.floorMaterial')}</label>
            <select .value="${room.floor_material || 'default'}"
                    @change="${e => {
                      const mat = e.target.value;
                      const preset = FLOOR_MATERIALS.find(m => m.id === mat);
                      const isDefaultCol = !room.color || room.color.toLowerCase() === '#e2e8f0' || room.color.toLowerCase() === '#eeeeee';
                      this.updateRoom(room.id, {
                        floor_material: mat === 'default' ? undefined : mat,
                        ...(isDefaultCol && preset && mat !== 'default' ? { color: preset.defaultColor } : {}),
                      });
                    }}">
              ${FLOOR_MATERIALS.map(m => html`
                <option value="${m.id}" ?selected="${(room.floor_material || 'default') === m.id}">${t(`floor.material.${m.id}`)}</option>
              `)}
            </select>
          </div>
        </div>
        <div class="field">
          <label>${t('editor.props.dimensions')}</label>
          <div class="readonly-value">${widthCm} x ${depthCm} cm</div>
        </div>
      </div>

      ${this.editPoints ? this._renderPointsEditor(room) : ''}
      ${this._renderWallsList(room)}

      <button class="delete-btn" @click="${() => store.deleteSelection()}">${t('editor.props.deleteRoom')}</button>
    `;
  }

  _renderSubPanel(room) {
    const sub = this.subSelection;
    if (sub.kind === 'vertex') {
      const pt = room.points[sub.index];
      if (!pt) return '';
      const prev = room.points[(sub.index - 1 + room.points.length) % room.points.length];
      const next = room.points[(sub.index + 1) % room.points.length];
      const wallBefore = Math.round(Math.hypot(pt[0] - prev[0], pt[1] - prev[1]));
      const wallAfter = Math.round(Math.hypot(next[0] - pt[0], next[1] - pt[1]));
      return html`
        <div class="sub-panel">
          <div class="sub-title">${t('editor.props.vertex', { index: sub.index + 1 })}</div>
          <div class="row-2col">
            <div class="field">
              <label>${t('editor.props.xCm')}</label>
              <input type="number" .value="${pt[0]}" @change="${e => this.updateRoomPoint(room.id, sub.index, 0, parseInt(e.target.value, 10))}" />
            </div>
            <div class="field">
              <label>${t('editor.props.zCm')}</label>
              <input type="number" .value="${pt[1]}" @change="${e => this.updateRoomPoint(room.id, sub.index, 1, parseInt(e.target.value, 10))}" />
            </div>
          </div>
          <div class="row-2col">
            <div class="field"><label>${t('editor.props.wallBefore')}</label><div class="readonly-value">${wallBefore} cm</div></div>
            <div class="field"><label>${t('editor.props.wallAfter')}</label><div class="readonly-value">${wallAfter} cm</div></div>
          </div>
          ${room.points.length > 3 ? html`
            <button class="delete-btn" style="margin-top:8px" @click="${() => this._deleteVertex(room.id, sub.index)}">${t('editor.props.deleteVertex')}</button>
          ` : ''}
        </div>
      `;
    }
    if (sub.kind === 'wall') {
      const a = room.points[sub.index];
      const b = room.points[(sub.index + 1) % room.points.length];
      if (!a || !b) return '';
      const len = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]));
      const angle = Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI);
      const normAngle = angle >= 0 ? angle : 360 + angle;
      const openWalls = room.open_walls || [];
      const isOpen = openWalls.includes(sub.index);
      return html`
        <div class="sub-panel">
          <div class="sub-title">${t('editor.props.wall', { index: sub.index + 1 })}</div>
          <div class="row-2col">
            <div class="field"><label>${t('editor.props.length')}</label><div class="readonly-value">${len} cm</div></div>
            <div class="field"><label>${t('common.angle')}</label><div class="readonly-value">${normAngle}°</div></div>
          </div>
          <div class="row-2col">
            <div class="field"><label>${t('editor.props.from')}</label><div class="readonly-value">${a[0]}, ${a[1]}</div></div>
            <div class="field"><label>${t('editor.props.to')}</label><div class="readonly-value">${b[0]}, ${b[1]}</div></div>
          </div>
          <div class="field" style="margin-top:8px">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
              <input type="checkbox" .checked="${isOpen}"
                     @change="${() => this._toggleOpenWall(room.id, sub.index)}"
                     style="width:auto;accent-color:#ef4444" />
              <span>${isOpen ? t('editor.props.openWall') : t('editor.props.closedWall')}</span>
            </label>
            <p class="hint">${t('editor.props.openWallHint')}</p>
          </div>
          <button class="delete-btn" style="margin-top:8px;background:#2563eb" @click="${() => this._addVertexOnWall(room.id, sub.index)}">${t('editor.props.insertVertex')}</button>
        </div>
      `;
    }
    return '';
  }

  _deleteVertex(roomId, index) {
    const config = store.getState().config;
    store.pushHistory();
    store.setConfig({
      rooms: config.rooms.map(r =>
        r.id === roomId
          ? {
              ...r,
              points: r.points.filter((_, i) => i !== index),
              open_walls: recalculateOpenWalls(r.open_walls, 'delete', index)
            }
          : r
      )
    });
    store.setUI({ subSelection: null });
  }

  _toggleOpenWall(roomId, wallIndex) {
    const config = store.getState().config;
    const room = config.rooms.find(r => r.id === roomId);
    if (!room) return;
    const openWalls = room.open_walls || [];
    const isOpen = openWalls.includes(wallIndex);
    const newOpenWalls = isOpen
      ? openWalls.filter(i => i !== wallIndex)
      : [...openWalls, wallIndex].sort((a, b) => a - b);
    store.setConfig({
      rooms: config.rooms.map(r =>
        r.id === roomId ? { ...r, open_walls: newOpenWalls } : r
      )
    });
  }

  _addVertexOnWall(roomId, wallIndex) {
    const config = store.getState().config;
    const room = config.rooms.find(r => r.id === roomId);
    if (!room) return;
    const a = room.points[wallIndex];
    const b = room.points[(wallIndex + 1) % room.points.length];
    const mid = [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)];
    const insertAt = wallIndex + 1;
    const newPoints = [...room.points.slice(0, insertAt), mid, ...room.points.slice(insertAt)];
    store.pushHistory();
    store.setConfig({
      rooms: config.rooms.map(r => r.id === roomId
        ? { ...r, points: newPoints, open_walls: recalculateOpenWalls(r.open_walls, 'insert', insertAt) }
        : r)
    });
    store.setUI({ subSelection: { kind: 'vertex', roomId, index: insertAt } });
  }

  _renderMultiSubPanel() {
    const items = this.multiSubSelection;
    const vertices = items.filter(s => s.kind === 'vertex');
    const walls = items.filter(s => s.kind === 'wall');
    return html`
      <div class="sub-panel" style="border-color:#f59e0b">
        <div class="sub-title" style="color:#f59e0b">${t('editor.props.multiSelection')}</div>
        <div style="font-size:12px;color:#ccc;margin-bottom:8px">
          ${t('editor.props.multiCount', { vertices: vertices.length, walls: walls.length })}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="delete-btn" style="margin:0;padding:6px 12px;font-size:12px;background:#dc2626;flex:1"
                  @click="${() => store.deleteMultiSubSelection()}">
            ${t('editor.props.deleteSelected')}
          </button>
          <button class="delete-btn" style="margin:0;padding:6px 12px;font-size:12px;background:#444;flex:1"
                  @click="${() => store.clearMultiSubSelection()}">
            ${t('editor.props.clearSelection')}
          </button>
        </div>
        <p class="hint" style="margin-top:6px">${t('editor.props.multiHint')}</p>
      </div>
    `;
  }

  _renderPointsEditor(room) {
    const sub = this.subSelection;
    return html`
      <div class="section">
        <div class="section-title">${t('editor.props.vertices', { count: room.points.length })}</div>
        <p class="hint">${t('editor.props.verticesHint')}</p>
        <div class="points-grid">
          <span class="col-label"></span>
          <span class="col-label">X</span>
          <span class="col-label">Z</span>
          ${room.points.map((p, i) => {
            const active = sub?.kind === 'vertex' && sub?.index === i;
            return html`
              <span class="col-label" style="${active ? 'color:#ef4444;font-weight:bold' : ''}"
                    @click="${() => store.setUI({ subSelection: { kind: 'vertex', roomId: room.id, index: i } })}">#${i + 1}</span>
              <input type="number" class="point-input" .value="${p[0]}"
                     style="${active ? 'border-color:#ef4444' : ''}"
                     @change="${e => this.updateRoomPoint(room.id, i, 0, parseInt(e.target.value, 10))}" />
              <input type="number" class="point-input" .value="${p[1]}"
                     style="${active ? 'border-color:#ef4444' : ''}"
                     @change="${e => this.updateRoomPoint(room.id, i, 1, parseInt(e.target.value, 10))}" />
            `;
          })}
        </div>
      </div>
    `;
  }

  _renderWallsList(room) {
    const pts = room.points;
    if (pts.length < 2) return '';
    const sub = this.subSelection;
    const openWalls = room.open_walls || [];
    return html`
      <div class="section">
        <div class="section-title">${t('editor.props.walls', { count: pts.length })}</div>
        ${pts.map((a, i) => {
          const b = pts[(i + 1) % pts.length];
          const len = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]));
          const angle = Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI);
          const normAngle = angle >= 0 ? angle : 360 + angle;
          const active = sub?.kind === 'wall' && sub?.index === i;
          const isOpen = openWalls.includes(i);
          return html`
            <div class="wall-info ${active ? 'active' : ''}"
                 @click="${() => store.setUI({ subSelection: { kind: 'wall', roomId: room.id, index: i } })}">
              <div class="wall-info-row">
                <span class="wall-info-label">${t('editor.props.wall', { index: i + 1 })}${isOpen ? ' ' + t('editor.props.wallOpen') : ''}</span>
                <span>${len} cm</span>
                <span>${normAngle}°</span>
              </div>
            </div>
          `;
        })}
      </div>
    `;
  }

  renderDoorProperties() {
    const door = this.config.doors[this.selection.index];
    if (!door) return this.renderGlobalConfig();
    const idx = this.selection.index;
    return html`
      <div class="section">
        <div class="section-title">${t('editor.props.door')}</div>
        <div class="field">
          <label>${t('editor.props.doorType')}</label>
          <sprite-select .value="${door.door_type || 'single'}"
                  .options="${DOOR_TYPES.map(type => ({ value: type, label: t(`door.type.${type}`), icon: doorThumb(type, door.swing) }))}"
                  @change="${e => this.updateDoor(idx, { door_type: e.target.value })}"></sprite-select>
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('editor.props.xCm')}</label><input type="number" .value="${door.x}" @change="${e => this.updateDoor(idx, { x: parseSafeInt(e.target.value, door.x) })}" /></div>
          <div class="field"><label>${t('editor.props.zCm')}</label><input type="number" .value="${door.z}" @change="${e => this.updateDoor(idx, { z: parseSafeInt(e.target.value, door.z) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('common.width')}</label><input type="number" min="20" .value="${door.w}" @change="${e => this.updateDoor(idx, { w: parseSafeInt(e.target.value, door.w, 20, 500) })}" /></div>
          <div class="field"><label>${t('common.height')}</label><input type="number" min="50" .value="${door.h}" @change="${e => this.updateDoor(idx, { h: parseSafeInt(e.target.value, door.h, 50, 400) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('common.rotation')}</label><input type="number" .value="${door.rot ?? 0}" @change="${e => this.updateDoor(idx, { rot: parseSafeInt(e.target.value, door.rot ?? 0, 0, 360) })}" /></div>
          <div class="field">
            <label>${t('editor.props.swing')}</label>
            <sprite-select .value="${door.swing || 'in'}"
                  .options="${['in', 'out'].map(sw => ({ value: sw, label: t(sw === 'in' ? 'editor.props.swingIn' : 'editor.props.swingOut'), icon: doorThumb(door.door_type || 'single', sw) }))}"
                  @change="${e => this.updateDoor(idx, { swing: e.target.value })}"></sprite-select>
          </div>
        </div>
        <div class="field">
          <label>Offset (cm)</label>
          <input type="number" .value="${door.offset ?? 0}" @change="${e => this.updateDoor(idx, { offset: parseSafeInt(e.target.value, 0) })}" />
        </div>
        <div class="field">
          <label>${t('editor.selection.entities')}</label>
          <input placeholder="binary_sensor.door_main"
                 .value="${(door.entities || []).join(', ')}"
                 @change="${e => this.updateDoor(idx, { entities: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}" />
          ${this.renderOpeningSuggestions('door', door, u => this.updateDoor(idx, u))}
        </div>
      </div>
      <button class="delete-btn" @click="${() => store.deleteSelection()}">${t('editor.props.deleteDoor')}</button>
    `;
  }

  renderWindowProperties() {
    const w = this.config.windows[this.selection.index];
    if (!w) return this.renderGlobalConfig();
    const idx = this.selection.index;
    return html`
      <div class="section">
        <div class="section-title">${t('editor.props.window')}</div>
        <div class="field">
          <label>${t('editor.props.windowType')}</label>
          <sprite-select .value="${w.window_type || 'standard'}"
                  .options="${WINDOW_TYPES.map(type => ({ value: type, label: t(`window.type.${type}`), icon: windowThumb(type) }))}"
                  @change="${e => this.updateWindow(idx, { window_type: e.target.value })}"></sprite-select>
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('editor.props.xCm')}</label><input type="number" .value="${w.x}" @change="${e => this.updateWindow(idx, { x: parseSafeInt(e.target.value, w.x) })}" /></div>
          <div class="field"><label>${t('editor.props.zCm')}</label><input type="number" .value="${w.z}" @change="${e => this.updateWindow(idx, { z: parseSafeInt(e.target.value, w.z) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('common.width')}</label><input type="number" min="20" .value="${w.w}" @change="${e => this.updateWindow(idx, { w: parseSafeInt(e.target.value, w.w, 20, 1000) })}" /></div>
          <div class="field"><label>${t('common.height')}</label><input type="number" min="20" .value="${w.h}" @change="${e => this.updateWindow(idx, { h: parseSafeInt(e.target.value, w.h, 20, 400) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('common.rotation')}</label><input type="number" .value="${w.rot ?? 0}" @change="${e => this.updateWindow(idx, { rot: parseSafeInt(e.target.value, w.rot ?? 0, 0, 360) })}" /></div>
          <div class="field"><label>${t('editor.props.windowElevation')}</label><input type="number" min="0" .value="${w.y ?? WINDOW_ELEVATION}" @change="${e => this.updateWindow(idx, { y: parseSafeInt(e.target.value, w.y ?? WINDOW_ELEVATION, 0, 300) })}" /></div>
        </div>
        <div class="field">
          <label>${t('editor.selection.entities')}</label>
          <input placeholder="cover.blinds, binary_sensor.window"
                 .value="${(w.entities || []).join(', ')}"
                 @change="${e => this.updateWindow(idx, { entities: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}" />
          ${this.renderOpeningSuggestions('window', w, u => this.updateWindow(idx, u))}
        </div>
      </div>
      <button class="delete-btn" @click="${() => store.deleteSelection()}">${t('editor.props.deleteWindow')}</button>
    `;
  }

  renderEntityProperties() {
    const idx = this.config.entities.findIndex(e => e.entity_id === this.selection.id);
    const entity = this.config.entities[idx];
    if (!entity) return this.renderGlobalConfig();
    const rooms = this.config.rooms || [];
    return html`
      <div class="section">
        <div class="section-title">${t('editor.props.entity')}</div>
        <div class="field">
          <label>${t('editor.props.entityId')}</label>
          <input list="ha-entities" .value="${entity.entity_id}" @change="${e => {
            const newId = e.target.value.trim();
            if (!newId) return;
            const hass = getHass();
            const inferred = hass?.states?.[newId] ? inferEntityType(newId, hass.states[newId]) : null;
            this.updateEntity(idx, { entity_id: newId, ...(inferred ? { type: inferred } : {}) });
            store.setUI({ selection: { ...this.selection, id: newId } });
          }}" />
          ${this.renderEntityDatalist()}
        </div>
        <div class="field">
          <label>${t('common.name')}</label>
          <input placeholder="Optional override" .value="${entity.name_override || ''}"
                 @change="${e => this.updateEntity(idx, { name_override: e.target.value.trim() || undefined })}" />
        </div>
        <div class="row-2col">
          <div class="field">
            <label>${t('common.type')}</label>
            <sprite-select .value="${entity.type}"
                  .options="${[...ENTITY_TYPE_OPTIONS, ...(entity.type === 'tv_wall' ? ['tv_wall'] : [])].map(id => ({ value: id, label: t(`common.entityType.${id}`), icon: entitySpriteSvg(id, 34) }))}"
                  @change="${e => this.updateEntity(idx, { type: e.target.value })}"></sprite-select>
          </div>
          <div class="field">
            <label>${t('editor.props.room')}</label>
            <select .value="${entity.room ?? ''}" @change="${e => this.updateEntity(idx, { room: e.target.value || null })}">
              <option value="">— Exterior —</option>
              ${rooms.map(r => html`<option value="${r.id}" ?selected="${r.id === entity.room}">${r.name || r.id}</option>`)}
            </select>
          </div>
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('editor.props.xRel')}</label><input type="number" .value="${entity.x ?? 0}" @change="${e => this.updateEntity(idx, { x: parseSafeInt(e.target.value, entity.x ?? 0) })}" /></div>
          <div class="field"><label>${t('editor.props.zRel')}</label><input type="number" .value="${entity.z ?? 0}" @change="${e => this.updateEntity(idx, { z: parseSafeInt(e.target.value, entity.z ?? 0) })}" /></div>
        </div>
        <div class="field"><label>${t('editor.props.heightOffset')}</label><input type="number" step="0.05" min="0" max="1" .value="${entity.height_offset ?? 0.8}" @change="${e => this.updateEntity(idx, { height_offset: parseSafeFloat(e.target.value, entity.height_offset ?? 0.8, 0, 1) })}" /></div>

        ${entity.type === 'light' ? html`
          <div class="field">
            <label>${t('editor.props.lightType')}</label>
            <sprite-select .value="${entity.light_type || 'bulb'}"
                  .options="${LIGHT_TYPE_OPTIONS.map(lt => ({ value: lt, label: t(`editor.props.lightType.${lt}`), icon: entitySpriteSvg(lt === 'bulb' ? 'light' : `light_${lt}`, 34) }))}"
                  @change="${e => this.updateEntity(idx, { light_type: e.target.value })}"></sprite-select>
          </div>
          ${entity.light_type === 'strip' || entity.light_type === 'tube' ? html`
            <div class="row-2col">
              <div class="field"><label>${t('editor.props.length')}</label><input type="number" min="10" .value="${entity.length ?? 100}" @change="${e => this.updateEntity(idx, { length: parseSafeInt(e.target.value, 100, 10, 1000) })}" /></div>
              <div class="field"><label>${t('common.rotation')}</label><input type="number" .value="${entity.rot ?? 0}" @change="${e => this.updateEntity(idx, { rot: parseSafeInt(e.target.value, 0, 0, 360) })}" /></div>
            </div>
          ` : ''}
          ${entity.light_type === 'spot' ? html`
            <div class="field"><label>Cone Angle (°)</label><input type="number" min="5" max="90" .value="${entity.angle ?? entity.fov ?? 30}" @change="${e => this.updateEntity(idx, { angle: parseSafeInt(e.target.value, 30, 5, 90) })}" /></div>
          ` : ''}
        ` : ''}

        ${entity.type === 'camera' ? html`
          <div class="row-2col">
            <div class="field"><label>FOV (°)</label><input type="number" min="10" max="170" .value="${entity.fov ?? 90}" @change="${e => this.updateEntity(idx, { fov: parseSafeInt(e.target.value, 90, 10, 170) })}" /></div>
            <div class="field"><label>Range (cm)</label><input type="number" min="50" .value="${entity.fov_range ?? 300}" @change="${e => this.updateEntity(idx, { fov_range: parseSafeInt(e.target.value, 300, 50, 2000) })}" /></div>
          </div>
          <div class="field"><label>${t('common.rotation')}</label><input type="number" .value="${entity.rot ?? 0}" @change="${e => this.updateEntity(idx, { rot: parseSafeInt(e.target.value, 0, 0, 360) })}" /></div>
        ` : ''}
      </div>
      <button class="delete-btn" @click="${() => store.deleteSelection()}">${t('editor.props.deleteEntity')}</button>
    `;
  }

  _moveRoomToFloor(roomId, targetFloorIndex) {
    if (targetFloorIndex === this.currentFloorIndex) return;
    const { config } = store.getState();
    if (!config.floors.length || targetFloorIndex >= config.floors.length) return;

    store.pushHistory();

    const room = config.rooms.find(r => r.id === roomId);
    if (!room) return;

    const relatedEntities = config.entities.filter(e => e.room === roomId);
    const relatedAesthetics = (config.aesthetics || []).filter(a => a.room === roomId);

    const targetFloor = config.floors[targetFloorIndex];
    targetFloor.rooms = [...(targetFloor.rooms || []), room];
    targetFloor.entities = [...(targetFloor.entities || []), ...relatedEntities];
    targetFloor.aesthetics = [...(targetFloor.aesthetics || []), ...relatedAesthetics];

    store.setConfig({
      rooms: config.rooms.filter(r => r.id !== roomId),
      entities: config.entities.filter(e => e.room !== roomId),
      aesthetics: (config.aesthetics || []).filter(a => a.room !== roomId),
    });

    store.setUI({ selection: null });
  }

  renderAestheticProperties() {
    const aesthetics = this.config.aesthetics || [];
    const aesthetic = aesthetics.find(a => a.id === this.selection.id);
    if (!aesthetic) return this.renderGlobalConfig();
    const rooms = this.config.rooms || [];
    return html`
      <div class="section">
        <div class="section-title">${t('editor.props.aesthetic')}</div>
        <div class="field">
          <label>${t('editor.props.aestheticType')}</label>
          <sprite-select .value="${aesthetic.type}"
                  .options="${AESTHETIC_TYPES.map(typ => ({ value: typ.id, label: t(`aesthetic.type.${typ.id}`), icon: furnitureSpriteSvg(typ.id, typ.color, 34) }))}"
                  @change="${e => this.updateAesthetic(aesthetic.id, { type: e.target.value })}"></sprite-select>
        </div>
        <div class="field">
          <label>${t('editor.props.name')}</label>
          <input .value="${aesthetic.name || ''}" @change="${e => this.updateAesthetic(aesthetic.id, { name: e.target.value })}" />
        </div>
        <div class="field">
          <label>${t('editor.props.linkedEntity')}</label>
          <input placeholder="media_player.tv, switch.fireplace…"
                 .value="${aesthetic.entity_id || ''}"
                 @change="${e => this.updateAesthetic(aesthetic.id, { entity_id: e.target.value.trim() || undefined })}" />
        </div>
        <div class="field">
          <label>${t('editor.props.room')}</label>
          <select .value="${aesthetic.room || ''}" @change="${e => this.updateAesthetic(aesthetic.id, { room: e.target.value })}">
            ${rooms.map(r => html`<option value="${r.id}" ?selected="${r.id === aesthetic.room}">${r.name || r.id}</option>`)}
          </select>
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('editor.props.aestheticWidth')}</label><input type="number" min="10" .value="${aesthetic.w || 100}" @change="${e => this.updateAesthetic(aesthetic.id, { w: parseSafeInt(e.target.value, aesthetic.w || 100, 10, 2000) })}" /></div>
          <div class="field"><label>${t('editor.props.aestheticDepth')}</label><input type="number" min="10" .value="${aesthetic.d || 100}" @change="${e => this.updateAesthetic(aesthetic.id, { d: parseSafeInt(e.target.value, aesthetic.d || 100, 10, 2000) })}" /></div>
        </div>
        <div class="field">
          <label>${t('editor.props.aestheticHeight')}</label>
          <input type="number" min="5" max="300" .value="${aesthetic.h3d ?? AESTHETIC_TYPES.find(typ => typ.id === aesthetic.type)?.h3d ?? 80}"
                 @change="${e => this.updateAesthetic(aesthetic.id, { h3d: parseSafeInt(e.target.value, aesthetic.h3d ?? 80, 5, 300) })}" />
        </div>
        <div class="row-2col">
          <div class="field"><label>${t('editor.props.xRel')}</label><input type="number" .value="${aesthetic.x || 0}" @change="${e => this.updateAesthetic(aesthetic.id, { x: parseSafeInt(e.target.value, aesthetic.x || 0) })}" /></div>
          <div class="field"><label>${t('editor.props.zRel')}</label><input type="number" .value="${aesthetic.z || 0}" @change="${e => this.updateAesthetic(aesthetic.id, { z: parseSafeInt(e.target.value, aesthetic.z || 0) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field">
            <label>${t('common.rotation')}</label>
            <input type="number" min="0" max="359" step="15" .value="${aesthetic.rot || 0}" @change="${e => this.updateAesthetic(aesthetic.id, { rot: parseSafeInt(e.target.value, aesthetic.rot || 0, 0, 359) })}" />
            <div class="rot-pills">
              <button class="rot-pill" @click="${() => store.rotateSelection(-90)}">-90</button>
              <button class="rot-pill" @click="${() => store.rotateSelection(-15)}">-15</button>
              <button class="rot-pill" @click="${() => store.rotateSelection(15)}">+15</button>
              <button class="rot-pill" @click="${() => store.rotateSelection(90)}">+90</button>
            </div>
          </div>
          <div class="field">
            <label>${t('editor.props.color')}</label>
            <input type="color" class="color-input" .value="${aesthetic.color || AESTHETIC_TYPES.find(typ => typ.id === aesthetic.type)?.color || '#607d8b'}" @change="${e => this.updateAesthetic(aesthetic.id, { color: e.target.value })}" />
          </div>
        </div>
      </div>
      <button class="delete-btn" @click="${() => store.deleteSelection()}">${t('editor.props.deleteAesthetic')}</button>
    `;
  }

  updateConfig(u) { store.setConfig({ ...this.config, ...u }); }
  updateRoom(id, u) { store.setConfig({ rooms: this.config.rooms.map(r => r.id === id ? { ...r, ...u } : r) }); }
  updateRoomPoint(roomId, pi, ci, v) {
    if (Number.isNaN(v)) return;
    store.setConfig({ rooms: this.config.rooms.map(r => {
      if (r.id !== roomId) return r;
      return { ...r, points: r.points.map((p, i) => i === pi ? (ci === 0 ? [v, p[1]] : [p[0], v]) : p) };
    })});
  }
  updateDoor(i, u) { const d = [...this.config.doors]; d[i] = { ...d[i], ...u }; store.setConfig({ doors: d }); }
  updateWindow(i, u) { const w = [...this.config.windows]; w[i] = { ...w[i], ...u }; store.setConfig({ windows: w }); }
  updateEntity(i, u) { const e = [...this.config.entities]; e[i] = { ...e[i], ...u }; store.setConfig({ entities: e }); }
  updateAesthetic(id, u) { store.setConfig({ aesthetics: (this.config.aesthetics || []).map(a => a.id === id ? { ...a, ...u } : a) }); }
}
customElements.define('properties-panel', PropertiesPanel);
