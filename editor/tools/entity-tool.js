import { store } from '../state/editor-store.js';
import { findContainingRoom, stageToContent } from '../utils/geometry.js';
import { snapToGridIfEnabled } from '../utils/snap.js';
import { DIMENSIONS } from '../../src/constants.js';
import { t } from '../../src/i18n/index.js';
import { ENTITY_COLORS, entityIconHtml } from '../utils/icons.js';
import { buildEntitySpriteGroup } from '../canvas/layers/entity-layer.js';

const ENTITY_TYPE_IDS = ['light', 'climate', 'cover', 'sensor', 'camera', 'switch', 'other'];

export class EntityTool {
  constructor(stage, layer, overlayLayer = null) {
    this.stage = stage;
    this.layer = layer;
    this.overlayLayer = overlayLayer || layer;
    this.isActive = false;
    this.activePicker = null;
    this._outsideHandler = null;
    this._escHandler = null;
    this._ghostGroup = null;

    this.handleClick = this.handleClick.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  activate() {
    this.isActive = true;
    this.stage.on('click', this.handleClick);
    this.stage.on('mousemove', this.handleMouseMove);
    document.addEventListener('keydown', this.handleKeyDown);
  }

  deactivate() {
    this.isActive = false;
    this.stage.off('click', this.handleClick);
    this.stage.off('mousemove', this.handleMouseMove);
    document.removeEventListener('keydown', this.handleKeyDown);
    this.hidePicker();
    this._clearGhost();
  }

  _getPresetType() {
    const preset = store.getState().ui.pendingPreset;
    if (preset?.kind === 'entity' && ENTITY_TYPE_IDS.includes(preset.type)) {
      return preset.type;
    }
    return null;
  }

  _clearGhost() {
    if (this._ghostGroup) {
      this._ghostGroup.destroy();
      this._ghostGroup = null;
      this.overlayLayer?.batchDraw();
    }
  }

  handleMouseMove() {
    if (!this.isActive || !this.overlayLayer) return;
    const presetType = this._getPresetType();
    if (!presetType) {
      this._clearGhost();
      return;
    }
    const pos = stageToContent(this.stage);
    if (!pos) return;
    const snapped = snapToGridIfEnabled(pos, store);
    const room = findContainingRoom(store.getState().config.rooms, snapped);

    if (this._ghostGroup) this._ghostGroup.destroy();
    this._ghostGroup = buildEntitySpriteGroup(
      { type: presetType, entity_id: `${presetType}.new` },
      snapped.x,
      snapped.y,
      { isGhost: true, isSelected: Boolean(room) }
    );
    this._ghostGroup.listening(false);
    if (!room) this._ghostGroup.opacity(0.35);
    this.overlayLayer.add(this._ghostGroup);
    this.overlayLayer.batchDraw();
  }

  handleKeyDown(e) {
    if (!this.isActive) return;
    if (e.key === 'Escape') {
      this._clearGhost();
      this.hidePicker();
      store.setActiveTool('select');
    }
  }

  handleClick(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    if (store.getState().ui.layerLocked?.entities) return;

    const pos = stageToContent(this.stage);
    if (!pos) return;
    const rooms = store.getState().config.rooms;
    const room = findContainingRoom(rooms, pos);

    if (!room) return;

    const presetType = this._getPresetType();
    if (presetType) {
      this.placeEntity(pos, room, presetType, { keepArmed: e.evt.shiftKey });
      return;
    }

    this.showPicker(e.evt, pos, room);
  }

  showPicker(evt, pos, room) {
    this.hidePicker();

    const picker = document.createElement('div');
    let left = evt.clientX;
    let top = evt.clientY;

    const pickerW = 240;
    const pickerH = 220;
    if (left + pickerW > window.innerWidth) left = window.innerWidth - pickerW - 8;
    if (top + pickerH > window.innerHeight) top = window.innerHeight - pickerH - 8;

    picker.style.cssText = `
      position: fixed; left: ${left}px; top: ${top}px; width: ${pickerW}px;
      background: #222; border: 1px solid #444; border-radius: 10px;
      padding: 8px; z-index: 1000; box-shadow: 0 10px 28px rgba(0,0,0,0.65);
      display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px;
    `;

    ENTITY_TYPE_IDS.forEach((typeId) => {
      const color = ENTITY_COLORS[typeId] || ENTITY_COLORS.other;
      const btn = document.createElement('button');
      btn.style.cssText = `
        display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 10px;
        background: #2c2c2c; border: 1px solid #3a3a3a; border-radius: 6px;
        color: #f1f5f9; cursor: pointer; text-align: left; font-size: 12px;
      `;
      const iconWrap = document.createElement('span');
      iconWrap.style.cssText = `
        display:inline-flex; align-items:center; justify-content:center;
        width:24px; height:24px; border-radius:50%; background:#1e293b;
        border:1.5px solid ${color}; flex-shrink:0;
      `;
      iconWrap.innerHTML = entityIconHtml(typeId, 13, color);
      const label = document.createElement('span');
      label.textContent = t(`common.entityType.${typeId}`);
      btn.appendChild(iconWrap);
      btn.appendChild(label);
      btn.onmouseenter = () => { btn.style.background = '#383838'; btn.style.borderColor = color; };
      btn.onmouseleave = () => { btn.style.background = '#2c2c2c'; btn.style.borderColor = '#3a3a3a'; };
      btn.onclick = () => {
        this.placeEntity(pos, room, typeId);
        this.hidePicker();
      };
      picker.appendChild(btn);
    });

    document.body.appendChild(picker);
    this.activePicker = picker;

    this._outsideHandler = (ev) => {
      if (!picker.contains(ev.target)) {
        this.hidePicker();
      }
    };
    this._escHandler = (ev) => {
      if (ev.key === 'Escape') this.hidePicker();
    };
    setTimeout(() => {
      if (this.activePicker === picker) {
        document.addEventListener('mousedown', this._outsideHandler, true);
        document.addEventListener('keydown', this._escHandler, true);
      }
    }, 0);
  }

  hidePicker() {
    if (this._outsideHandler) {
      document.removeEventListener('mousedown', this._outsideHandler, true);
      this._outsideHandler = null;
    }
    if (this._escHandler) {
      document.removeEventListener('keydown', this._escHandler, true);
      this._escHandler = null;
    }
    if (this.activePicker) {
      this.activePicker.remove();
      this.activePicker = null;
    }
  }

  placeEntity(pos, room, type, { keepArmed = false } = {}) {
    const snapped = snapToGridIfEnabled(pos, store);
    const roomMinX = Math.min(...room.points.map((p) => p[0]));
    const roomMinZ = Math.min(...room.points.map((p) => p[1]));

    const existingIds = new Set((store.getState().config.entities || []).map((e) => e.entity_id));
    const entityId = store._uniqueId(`${type}.unnamed`, existingIds);
    const typeDefaults = DIMENSIONS.ENTITY_POSITION_DEFAULTS[type] || {};

    const entity = {
      entity_id: entityId,
      room: room.id,
      type,
      x: Math.round(snapped.x - roomMinX),
      z: Math.round(snapped.y - roomMinZ),
      height_offset: typeDefaults.height_offset ?? 0.8,
    };

    if (type === 'light') entity.light_type = 'bulb';

    store.pushHistory();
    const entities = [...store.getState().config.entities, entity];
    store.setConfig({ entities });
    if (keepArmed) {
      store.setUI({ selection: { type: 'entity', index: entities.length - 1, id: entityId } });
    } else {
      this._clearGhost();
      store.setUI({ activeTool: 'select', pendingPreset: null, selection: { type: 'entity', index: entities.length - 1, id: entityId } });
    }
  }
}
