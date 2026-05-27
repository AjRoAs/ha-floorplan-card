import { store } from '../state/editor-store.js';
import { findContainingRoom } from '../utils/geometry.js';
import { snapToGridIfEnabled } from '../utils/snap.js';

const ENTITY_TYPES = [
  { id: 'light', label: 'Light' },
  { id: 'climate', label: 'Climate' },
  { id: 'sensor', label: 'Sensor' },
  { id: 'camera', label: 'Camera' },
  { id: 'switch', label: 'Switch' },
  { id: 'other', label: 'Other' }
];

export class EntityTool {
  constructor(stage, layer) {
    this.stage = stage;
    this.layer = layer;
    this.isActive = false;
    this.unnamedCounters = {};
    
    this.handleClick = this.handleClick.bind(this);
  }
  
  activate() {
    this.isActive = true;
    this.stage.on('click', this.handleClick);
  }
  
  deactivate() {
    this.isActive = false;
    this.stage.off('click', this.handleClick);
    this.hidePicker();
  }
  
  handleClick(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    
    const pos = this.stage.getPointerPosition();
    const rooms = store.getState().config.rooms;
    const room = findContainingRoom(rooms, { x: pos.x, y: pos.y });
    
    if (!room) return;
    this.showPicker(e.evt, pos, room);
  }
  
  showPicker(evt, pos, room) {
    this.hidePicker();
    
    const picker = document.createElement('div');
    
    // Use viewport coordinates for positioning
    let left = evt.clientX;
    let top = evt.clientY;
    
    // Bounds checking: adjust if picker would overflow viewport
    const pickerW = 160;
    const pickerH = 240;
    if (left + pickerW > window.innerWidth) left = window.innerWidth - pickerW - 8;
    if (top + pickerH > window.innerHeight) top = window.innerHeight - pickerH - 8;
    
    picker.style.cssText = `
      position: fixed; left: ${left}px; top: ${top}px;
      background: #252525; border: 1px solid #444; border-radius: 8px;
      padding: 8px; z-index: 1000; box-shadow: 0 4px 12px rgba(0,0,0,0.5);
    `;
    
    ENTITY_TYPES.forEach(type => {
      const btn = document.createElement('button');
      btn.textContent = type.label;
      btn.style.cssText = `
        display: block; width: 100%; padding: 8px 16px; margin: 4px 0;
        background: #333; border: none; border-radius: 4px;
        color: white; cursor: pointer; text-align: left;
      `;
      btn.onclick = () => {
        this.placeEntity(pos, room, type.id);
        picker.remove();
      };
      picker.appendChild(btn);
    });
    
    document.body.appendChild(picker);
    this.activePicker = picker;
  }
  
  hidePicker() {
    if (this.activePicker) {
      this.activePicker.remove();
      this.activePicker = null;
    }
  }
  
  placeEntity(pos, room, type) {
    const snapped = snapToGridIfEnabled({ x: pos.x, y: pos.y }, store);
    const roomMinX = Math.min(...room.points.map(p => p[0]));
    const roomMinZ = Math.min(...room.points.map(p => p[1]));
    
    const counter = (this.unnamedCounters[type] || 0) + 1;
    this.unnamedCounters[type] = counter;
    
    const entity = {
      entity_id: `${type}.unnamed_${counter}`,
      room: room.id,
      type: type,
      x: Math.round(snapped.x - roomMinX),
      z: Math.round(snapped.y - roomMinZ),
      height_offset: 0.8
    };
    
    if (type === 'light') entity.light_type = 'bulb';
    
    const entities = [...store.getState().config.entities, entity];
    store.setConfig({ entities });
    store.setActiveTool('select');
  }
}
