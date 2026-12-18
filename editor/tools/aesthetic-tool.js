import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { findContainingRoom, stageToContent } from '../utils/geometry.js';
import { snapToGridIfEnabled } from '../utils/snap.js';
import { AESTHETIC_TYPES } from '../../src/constants.js';
import { t } from '../../src/i18n/index.js';
import { furnitureSpriteHtml } from '../utils/icons.js';
import { addAestheticKonvaShapes } from '../canvas/layers/aesthetic-layer.js';

const TYPE_MAP = new Map(AESTHETIC_TYPES.map((item) => [item.id, item]));

export class AestheticTool {
  constructor(stage, overlayLayer = null) {
    this.stage = stage;
    this.overlayLayer = overlayLayer;
    this.isActive = false;
    this._activePicker = null;
    this._outsideHandler = null;
    this._escHandler = null;
    this._ghostGroup = null;
    this._ghostRot = 0;
    this._ghostTypeId = null;

    this.handleClick = this.handleClick.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  activate() {
    this.isActive = true;
    this._ghostRot = 0;
    this.stage.on('click', this.handleClick);
    this.stage.on('mousemove', this.handleMouseMove);
    document.addEventListener('keydown', this.handleKeyDown);
  }

  deactivate() {
    this.isActive = false;
    this.stage.off('click', this.handleClick);
    this.stage.off('mousemove', this.handleMouseMove);
    document.removeEventListener('keydown', this.handleKeyDown);
    this._hidePicker();
    this._clearGhost();
  }

  _getPresetType() {
    const preset = store.getState().ui.pendingPreset;
    if (preset?.kind === 'aesthetic' && preset.type) {
      return TYPE_MAP.get(preset.type) || null;
    }
    return null;
  }

  _clearGhost() {
    if (this._ghostGroup) {
      this._ghostGroup.destroy();
      this._ghostGroup = null;
      this._ghostTypeId = null;
      this.overlayLayer?.batchDraw();
    }
  }

  _updateGhost(pos) {
    if (!this.overlayLayer) return;
    const typeInfo = this._getPresetType();
    if (!typeInfo || !pos) {
      this._clearGhost();
      return;
    }

    const snapped = snapToGridIfEnabled(pos, store);
    const room = findContainingRoom(store.getState().config.rooms, snapped);
    const valid = Boolean(room);

    if (this._ghostGroup) {
      this._ghostGroup.destroy();
    }
    this._ghostTypeId = typeInfo.id;
    this._ghostGroup = new Konva.Group({
      x: snapped.x,
      y: snapped.y,
      rotation: this._ghostRot,
      listening: false,
    });
    addAestheticKonvaShapes(this._ghostGroup, typeInfo.id, typeInfo.w, typeInfo.d, typeInfo.color, {
      stroke: valid ? '#22c55e' : '#ef4444',
      strokeWidth: 2.2,
      isGhost: true,
    });
    this.overlayLayer.add(this._ghostGroup);
    this.overlayLayer.batchDraw();
  }

  handleMouseMove() {
    if (!this.isActive) return;
    const pos = stageToContent(this.stage);
    this._updateGhost(pos);
  }

  handleKeyDown(e) {
    if (!this.isActive) return;
    if (e.key === 'r' || e.key === 'R') {
      if (this._getPresetType()) {
        this._ghostRot = (this._ghostRot + 90) % 360;
        const pos = stageToContent(this.stage);
        if (pos) this._updateGhost(pos);
      }
    } else if (e.key === 'Escape') {
      this._clearGhost();
      this._hidePicker();
      store.setActiveTool('select');
    }
  }

  handleClick(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    if (store.getState().ui.layerLocked?.aesthetics) return;

    const pos = stageToContent(this.stage);
    if (!pos) return;
    const rooms = store.getState().config.rooms;
    const room = findContainingRoom(rooms, pos);
    if (!room) return;

    const presetType = this._getPresetType();
    if (presetType) {
      this.placeAesthetic(pos, room, presetType, {
        rot: this._ghostRot,
        keepArmed: e.evt.shiftKey,
      });
      return;
    }

    this._showPicker(e.evt, pos, room);
  }

  _showPicker(evt, pos, room) {
    this._hidePicker();

    const picker = document.createElement('div');
    let left = evt.clientX;
    let top = evt.clientY;
    const pickerW = 300;
    const pickerH = 380;
    if (left + pickerW > window.innerWidth) left = window.innerWidth - pickerW - 8;
    if (top + pickerH > window.innerHeight) top = window.innerHeight - pickerH - 8;

    picker.style.cssText = `
      position: fixed; left: ${left}px; top: ${top}px; width: ${pickerW}px;
      background: #222; border: 1px solid #444; border-radius: 10px;
      padding: 8px; z-index: 1000; box-shadow: 0 10px 28px rgba(0,0,0,0.65);
      max-height: ${pickerH}px; overflow-y: auto;
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;
    `;

    AESTHETIC_TYPES.forEach((type) => {
      const btn = document.createElement('button');
      btn.style.cssText = `
        display: flex; flex-direction: column; align-items: center; gap: 3px;
        padding: 7px 4px; background: #2c2c2c; border: 1px solid #3a3a3a;
        border-radius: 6px; color: #e2e8f0; cursor: pointer; font-size: 10px;
      `;
      const thumb = document.createElement('span');
      thumb.innerHTML = furnitureSpriteHtml(type.id, type.color, 30);
      const label = document.createElement('span');
      label.textContent = t(`aesthetic.type.${type.id}`);
      label.style.cssText = 'max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      btn.appendChild(thumb);
      btn.appendChild(label);
      btn.onmouseenter = () => { btn.style.background = '#383838'; btn.style.borderColor = '#3b82f6'; };
      btn.onmouseleave = () => { btn.style.background = '#2c2c2c'; btn.style.borderColor = '#3a3a3a'; };
      btn.onclick = () => {
        this.placeAesthetic(pos, room, type);
        this._hidePicker();
      };
      picker.appendChild(btn);
    });

    document.body.appendChild(picker);
    this._activePicker = picker;

    this._outsideHandler = (e) => {
      if (!picker.contains(e.target)) {
        this._hidePicker();
      }
    };
    this._escHandler = (e) => {
      if (e.key === 'Escape') this._hidePicker();
    };
    setTimeout(() => {
      if (this._activePicker === picker) {
        document.addEventListener('mousedown', this._outsideHandler, true);
        document.addEventListener('keydown', this._escHandler, true);
      }
    }, 0);
  }

  _hidePicker() {
    if (this._outsideHandler) {
      document.removeEventListener('mousedown', this._outsideHandler, true);
      this._outsideHandler = null;
    }
    if (this._escHandler) {
      document.removeEventListener('keydown', this._escHandler, true);
      this._escHandler = null;
    }
    if (this._activePicker) {
      this._activePicker.remove();
      this._activePicker = null;
    }
  }

  placeAesthetic(pos, room, typeInfo, { rot = 0, keepArmed = false } = {}) {
    const snapped = snapToGridIfEnabled(pos, store);
    const roomMinX = Math.min(...room.points.map((p) => p[0]));
    const roomMinZ = Math.min(...room.points.map((p) => p[1]));

    const existingIds = new Set((store.getState().config.aesthetics || []).map((a) => a.id));
    const id = store._uniqueId(typeInfo.id, existingIds);

    const aesthetic = {
      id,
      type: typeInfo.id,
      name: '',
      room: room.id,
      x: Math.round(snapped.x - roomMinX - typeInfo.w / 2),
      z: Math.round(snapped.y - roomMinZ - typeInfo.d / 2),
      w: typeInfo.w,
      d: typeInfo.d,
      rot,
      color: typeInfo.color,
    };

    const aesthetics = [...(store.getState().config.aesthetics || []), aesthetic];
    store.pushHistory();
    store.setConfig({ aesthetics });
    if (keepArmed) {
      store.setUI({ selection: { type: 'aesthetic', id } });
    } else {
      this._clearGhost();
      store.setUI({ activeTool: 'select', pendingPreset: null, selection: { type: 'aesthetic', id } });
    }
  }
}
