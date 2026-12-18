import { store } from '../state/editor-store.js';
import { findContainingRoom, stageToContent } from '../utils/geometry.js';
import { snapToGridIfEnabled } from '../utils/snap.js';
import { DIMENSIONS } from '../../src/constants.js';
import { t } from '../../src/i18n/index.js';
import { ENTITY_COLORS, entitySpriteHtml } from '../utils/icons.js';
import { buildEntitySpriteGroup } from '../canvas/layers/entity-layer.js';

const ENTITY_TYPE_IDS = [
  'light', 'light_spot', 'light_strip', 'light_tube', 'light_lamp', 'climate', 'ac_wall', 'ac_portable', 'fan_ceiling', 'fan_pedestal',
  'cover', 'auto_door', 'auto_gate', 'garage_door', 'switch', 'plug',
  'tv', 'projector', 'speaker', 'speaker_ceiling', 'media', 'vacuum', 'vacuum_dock',
  'camera', 'alarm', 'lock', 'motion_sensor', 'door_sensor', 'sensor',
  'access_point', 'desktop_pc', 'tablet', 'person', 'other',
];

// Catalog presets that are a `light` with a fixture variant
const LIGHT_PRESETS = {
  light_spot: { light_type: 'spot', height_offset: 0.98 },
  light_strip: { light_type: 'strip', height_offset: 0.95, length: DIMENSIONS.ENTITIES_3D.STRIP_LENGTH_DEFAULT },
  light_tube: { light_type: 'tube', height_offset: 0.95, length: DIMENSIONS.ENTITIES_3D.TUBE_LENGTH_DEFAULT },
  light_lamp: { light_type: 'lamp', height_offset: 0.6 },
};

/** Entity fields a catalog preset id stands for (type + variant fields). */
export function presetEntityFields(presetType) {
  const light = LIGHT_PRESETS[presetType];
  if (light) return { type: 'light', ...light };
  if (presetType === 'light') return { type: 'light', light_type: 'bulb' };
  return { type: presetType };
}

const ENTITY_DOMAIN_MAP = {
  light_spot: 'light',
  light_strip: 'light',
  light_tube: 'light',
  light_lamp: 'light',
  projector: 'media_player',
  plug: 'switch',
  vacuum_dock: 'vacuum',
  tv: 'media_player',
  tv_wall: 'media_player',
  speaker: 'media_player',
  speaker_ceiling: 'media_player',
  media: 'media_player',
  fan: 'fan',
  fan_ceiling: 'fan',
  fan_pedestal: 'fan',
  ac_wall: 'climate',
  ac_portable: 'climate',
  alarm: 'alarm_control_panel',
  lock: 'lock',
  vacuum: 'vacuum',
  motion_sensor: 'binary_sensor',
  door_sensor: 'binary_sensor',
  auto_door: 'cover',
  auto_gate: 'cover',
  garage_door: 'cover',
  access_point: 'sensor',
  desktop_pc: 'sensor',
  tablet: 'sensor',
  person: 'person',
};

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
    if (!this.isActive) return;
    this._updateGhost(stageToContent(this.stage));
  }

  _updateGhost(pos) {
    if (!this.overlayLayer) return;
    const presetType = this._getPresetType();
    if (!presetType || !pos) {
      this._clearGhost();
      return;
    }
    const snapped = snapToGridIfEnabled(pos, store);
    const room = findContainingRoom(store.getState().config.rooms, snapped);

    if (this._ghostGroup) this._ghostGroup.destroy();
    this._ghostGroup = buildEntitySpriteGroup(
      { ...presetEntityFields(presetType), entity_id: `${presetType}.new` },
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

    const pickerW = 290;
    const pickerH = 340;
    if (left + pickerW > window.innerWidth) left = window.innerWidth - pickerW - 8;
    if (top + pickerH > window.innerHeight) top = window.innerHeight - pickerH - 8;

    picker.style.cssText = `
      position: fixed; left: ${left}px; top: ${top}px; width: ${pickerW}px;
      background: #222; border: 1px solid #444; border-radius: 10px;
      padding: 8px; z-index: 1000; box-shadow: 0 10px 28px rgba(0,0,0,0.65);
      max-height: ${pickerH}px; overflow-y: auto;
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;
    `;

    ENTITY_TYPE_IDS.forEach((typeId) => {
      const color = ENTITY_COLORS[typeId] || ENTITY_COLORS.other;
      const btn = document.createElement('button');
      btn.style.cssText = `
        display: flex; flex-direction: column; align-items: center; gap: 3px; width: 100%; padding: 7px 4px;
        background: #2c2c2c; border: 1px solid #3a3a3a; border-radius: 7px;
        color: #f1f5f9; cursor: pointer; text-align: center; font-size: 10px;
      `;
      const iconWrap = document.createElement('span');
      iconWrap.innerHTML = entitySpriteHtml(typeId, 30);
      const label = document.createElement('span');
      label.textContent = t(`common.entityType.${typeId}`);
      label.style.cssText = 'max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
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
    const domain = ENTITY_DOMAIN_MAP[type] || type;
    const baseName = ENTITY_DOMAIN_MAP[type] ? `${domain}.${type}` : `${domain}.unnamed`;
    const entityId = store._uniqueId(baseName, existingIds);
    const fields = presetEntityFields(type);
    const typeDefaults = DIMENSIONS.ENTITY_POSITION_DEFAULTS[fields.type] || {};

    const entity = {
      entity_id: entityId,
      room: room.id,
      x: Math.round(snapped.x - roomMinX),
      z: Math.round(snapped.y - roomMinZ),
      height_offset: typeDefaults.height_offset ?? 0.8,
      ...fields,
    };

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
