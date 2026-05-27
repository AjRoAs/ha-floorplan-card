import { store } from '../state/editor-store.js';
import { findContainingRoom } from '../utils/geometry.js';
import { snapToGridIfEnabled } from '../utils/snap.js';
import { AESTHETIC_TYPES } from '../../src/constants.js';

export class AestheticTool {
  constructor(stage) {
    this.stage = stage;
    this.isActive = false;
    this._counter = 0;
    this.handleClick = this.handleClick.bind(this);
  }

  activate() {
    this.isActive = true;
    this.stage.on('click', this.handleClick);
  }

  deactivate() {
    this.isActive = false;
    this.stage.off('click', this.handleClick);
    this._hidePicker();
  }

  handleClick(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    const pos = this.stage.getPointerPosition();
    const rooms = store.getState().config.rooms;
    const room = findContainingRoom(rooms, { x: pos.x, y: pos.y });
    if (!room) return;
    this._showPicker(e.evt, pos, room);
  }

  _showPicker(evt, pos, room) {
    this._hidePicker();

    const picker = document.createElement('div');
    let left = evt.clientX;
    let top = evt.clientY;
    const pickerW = 170;
    const pickerH = Math.min(AESTHETIC_TYPES.length * 36 + 16, 420);
    if (left + pickerW > window.innerWidth) left = window.innerWidth - pickerW - 8;
    if (top + pickerH > window.innerHeight) top = window.innerHeight - pickerH - 8;

    picker.style.cssText = `
      position: fixed; left: ${left}px; top: ${top}px;
      background: #252525; border: 1px solid #444; border-radius: 8px;
      padding: 8px; z-index: 1000; box-shadow: 0 4px 12px rgba(0,0,0,0.5);
      max-height: 420px; overflow-y: auto;
    `;

    AESTHETIC_TYPES.forEach(type => {
      const btn = document.createElement('button');
      const dot = document.createElement('span');
      dot.style.cssText = `display:inline-block;width:10px;height:10px;border-radius:50%;background:${type.color};margin-right:8px;flex-shrink:0;`;
      btn.style.cssText = `
        display: flex; align-items: center; width: 100%; padding: 7px 12px; margin: 2px 0;
        background: #333; border: none; border-radius: 4px;
        color: white; cursor: pointer; text-align: left; font-size: 13px;
      `;
      btn.appendChild(dot);
      btn.appendChild(document.createTextNode(type.label));
      btn.onmouseenter = () => { btn.style.background = '#444'; };
      btn.onmouseleave = () => { btn.style.background = '#333'; };
      btn.onclick = () => {
        this._placeAesthetic(pos, room, type);
        picker.remove();
        this._activePicker = null;
      };
      picker.appendChild(btn);
    });

    document.body.appendChild(picker);
    this._activePicker = picker;

    // Close on outside click
    const closeHandler = (e) => {
      if (!picker.contains(e.target)) {
        picker.remove();
        this._activePicker = null;
        document.removeEventListener('mousedown', closeHandler, true);
      }
    };
    setTimeout(() => document.addEventListener('mousedown', closeHandler, true), 0);
  }

  _hidePicker() {
    if (this._activePicker) {
      this._activePicker.remove();
      this._activePicker = null;
    }
  }

  _placeAesthetic(pos, room, typeInfo) {
    const snapped = snapToGridIfEnabled({ x: pos.x, y: pos.y }, store);
    const roomMinX = Math.min(...room.points.map(p => p[0]));
    const roomMinZ = Math.min(...room.points.map(p => p[1]));

    this._counter++;
    const id = `${typeInfo.id}_${this._counter}`;

    const aesthetic = {
      id,
      type: typeInfo.id,
      name: '',
      room: room.id,
      x: Math.round(snapped.x - roomMinX - typeInfo.w / 2),
      z: Math.round(snapped.y - roomMinZ - typeInfo.d / 2),
      w: typeInfo.w,
      d: typeInfo.d,
      rot: 0,
      color: typeInfo.color,
    };

    const aesthetics = [...(store.getState().config.aesthetics || []), aesthetic];
    store.pushHistory();
    store.setConfig({ aesthetics });
    store.setUI({ activeTool: 'select', selection: { type: 'aesthetic', id } });
  }
}
