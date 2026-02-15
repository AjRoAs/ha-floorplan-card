import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';

export class PropertiesPanel extends LitElement {
  static styles = css`
    :host { display: block; padding: 16px; color: #e5e5e5; }
    .section { margin-bottom: 20px; }
    .section-title { font-size: 12px; text-transform: uppercase; color: #888; margin-bottom: 8px; font-weight: 600; }
    .field { margin-bottom: 12px; }
    label { display: block; font-size: 12px; color: #aaa; margin-bottom: 4px; }
    input, select { width: 100%; padding: 8px 12px; background: #333; border: 1px solid #444; border-radius: 4px; color: white; font-size: 14px; box-sizing: border-box; }
    input:focus, select:focus { outline: none; border-color: #3b82f6; }
    .readonly-value { padding: 8px 12px; background: #222; border: 1px solid #333; border-radius: 4px; color: #888; font-size: 14px; }
    .delete-btn { width: 100%; padding: 10px; background: #dc2626; border: none; border-radius: 4px; color: white; cursor: pointer; font-size: 14px; margin-top: 20px; }
    .delete-btn:hover { background: #b91c1c; }
    .color-input { width: 60px; height: 36px; padding: 2px; cursor: pointer; }
    .points-grid { display: grid; grid-template-columns: auto 1fr 1fr; gap: 6px 12px; align-items: center; margin-top: 8px; }
    .points-grid .col-label { font-size: 11px; color: #888; }
    .point-input { width: 100%; padding: 6px 8px; font-size: 13px; }
  `;
  
  static properties = {
    selection: { state: true },
    config: { state: true }
  };
  
  constructor() {
    super();
    this.selection = store.getState().ui.selection;
    this.config = store.getState().config;
    store.addEventListener('change', () => {
      this.selection = store.getState().ui.selection;
      this.config = store.getState().config;
    });
  }
  
  render() {
    if (!this.selection) return this.renderGlobalConfig();
    
    switch (this.selection.type) {
      case 'room': return this.renderRoomProperties();
      case 'door': return this.renderDoorProperties();
      case 'window': return this.renderWindowProperties();
      case 'entity': return this.renderEntityProperties();
      default: return this.renderGlobalConfig();
    }
  }
  
  renderGlobalConfig() {
    return html`
      <div class="section">
        <div class="section-title">Global Configuration</div>
        <div class="field">
          <label>Title</label>
          <input .value="${this.config.title || ''}" @change="${e => this.updateConfig({ title: e.target.value })}" />
        </div>
        <div class="field">
          <label>North Offset (degrees)</label>
          <input type="number" .value="${this.config.north_offset || 0}" @change="${e => this.updateConfig({ north_offset: parseInt(e.target.value) })}" />
        </div>
      </div>
    `;
  }
  
  renderRoomProperties() {
    const room = this.config.rooms.find(r => r.id === this.selection.id);
    if (!room) return this.renderGlobalConfig();
    
    const xs = room.points.map(p => p[0]);
    const zs = room.points.map(p => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const widthCm = maxX - minX;
    const depthCm = maxZ - minZ;
    
    return html`
      <div class="section">
        <div class="section-title">Room</div>
        <div class="field"><label>ID</label><div class="readonly-value">${room.id}</div></div>
        <div class="field">
          <label>Name</label>
          <input .value="${room.name}" @change="${e => this.updateRoom(room.id, { name: e.target.value })}" />
        </div>
        <div class="field">
          <label>Color</label>
          <input type="color" class="color-input" .value="${room.color}" @change="${e => this.updateRoom(room.id, { color: e.target.value })}" />
        </div>
        <div class="field">
          <label>Dimensiones (aprox.)</label>
          <div class="readonly-value">${widthCm} × ${depthCm} cm</div>
        </div>
        <div class="field">
          <label>Vértices (X, Z en cm)</label>
          <div class="points-grid">
            <span class="col-label"></span>
            <span class="col-label">X</span>
            <span class="col-label">Z</span>
            ${room.points.map((p, i) => html`
              <span class="col-label">#${i + 1}</span>
              <input type="number" class="point-input" .value="${p[0]}" @change="${e => this.updateRoomPoint(room.id, i, 0, parseInt(e.target.value, 10))}" />
              <input type="number" class="point-input" .value="${p[1]}" @change="${e => this.updateRoomPoint(room.id, i, 1, parseInt(e.target.value, 10))}" />
            `)}
          </div>
        </div>
      </div>
      <button class="delete-btn" @click="${() => this.deleteRoom(room.id)}">Delete Room</button>
    `;
  }
  
  renderDoorProperties() {
    const door = this.config.doors[this.selection.index];
    if (!door) return this.renderGlobalConfig();
    
    return html`
      <div class="section">
        <div class="section-title">Door</div>
        <div class="field"><label>Position X</label><div class="readonly-value">${door.x}</div></div>
        <div class="field"><label>Position Z</label><div class="readonly-value">${door.z}</div></div>
        <div class="field">
          <label>Width</label>
          <input type="number" .value="${door.w}" @change="${e => this.updateDoor(this.selection.index, { w: parseInt(e.target.value) })}" />
        </div>
        <div class="field">
          <label>Height</label>
          <input type="number" .value="${door.h}" @change="${e => this.updateDoor(this.selection.index, { h: parseInt(e.target.value) })}" />
        </div>
        <div class="field">
          <label>Swing</label>
          <select .value="${door.swing || 'in'}" @change="${e => this.updateDoor(this.selection.index, { swing: e.target.value })}">
            <option value="in">In</option>
            <option value="out">Out</option>
          </select>
        </div>
      </div>
      <button class="delete-btn" @click="${() => this.deleteDoor(this.selection.index)}">Delete Door</button>
    `;
  }
  
  renderWindowProperties() {
    const window = this.config.windows[this.selection.index];
    if (!window) return this.renderGlobalConfig();
    
    return html`
      <div class="section">
        <div class="section-title">Window</div>
        <div class="field"><label>Position X</label><div class="readonly-value">${window.x}</div></div>
        <div class="field"><label>Position Z</label><div class="readonly-value">${window.z}</div></div>
        <div class="field">
          <label>Width</label>
          <input type="number" .value="${window.w}" @change="${e => this.updateWindow(this.selection.index, { w: parseInt(e.target.value) })}" />
        </div>
        <div class="field">
          <label>Height</label>
          <input type="number" .value="${window.h}" @change="${e => this.updateWindow(this.selection.index, { h: parseInt(e.target.value) })}" />
        </div>
        <div class="field">
          <label>Elevation</label>
          <input type="number" .value="${window.y || 90}" @change="${e => this.updateWindow(this.selection.index, { y: parseInt(e.target.value) })}" />
        </div>
      </div>
      <button class="delete-btn" @click="${() => this.deleteWindow(this.selection.index)}">Delete Window</button>
    `;
  }
  
  renderEntityProperties() {
    const idx = this.config.entities.findIndex(e => e.entity_id === this.selection.id);
    const entity = this.config.entities[idx];
    if (!entity) return this.renderGlobalConfig();
    
    return html`
      <div class="section">
        <div class="section-title">Entity</div>
        <div class="field">
          <label>Entity ID</label>
          <input .value="${entity.entity_id}" @change="${e => this.updateEntity(idx, { entity_id: e.target.value })}" />
        </div>
        <div class="field">
          <label>Type</label>
          <select .value="${entity.type}" @change="${e => this.updateEntity(idx, { type: e.target.value })}">
            <option value="light">Light</option>
            <option value="sensor">Sensor</option>
            <option value="camera">Camera</option>
            <option value="switch">Switch</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>
      <button class="delete-btn" @click="${() => this.deleteEntity(idx)}">Delete Entity</button>
    `;
  }
  
  updateConfig(updates) { store.setConfig({ ...this.config, ...updates }); }
  updateRoom(id, updates) { store.setConfig({ rooms: this.config.rooms.map(r => r.id === id ? { ...r, ...updates } : r) }); }
  updateRoomPoint(roomId, pointIndex, coordIndex, value) {
    if (Number.isNaN(value)) return;
    const rooms = this.config.rooms.map(r => {
      if (r.id !== roomId) return r;
      const points = r.points.map((p, i) =>
        i === pointIndex ? (coordIndex === 0 ? [value, p[1]] : [p[0], value]) : p
      );
      return { ...r, points };
    });
    store.setConfig({ rooms });
  }
  updateDoor(idx, updates) { const doors = [...this.config.doors]; doors[idx] = { ...doors[idx], ...updates }; store.setConfig({ doors }); }
  updateWindow(idx, updates) { const windows = [...this.config.windows]; windows[idx] = { ...windows[idx], ...updates }; store.setConfig({ windows }); }
  updateEntity(idx, updates) { const entities = [...this.config.entities]; entities[idx] = { ...entities[idx], ...updates }; store.setConfig({ entities }); }
  deleteRoom(id) { store.setConfig({ rooms: this.config.rooms.filter(r => r.id !== id) }); store.setUI({ selection: null }); }
  deleteDoor(idx) { store.setConfig({ doors: this.config.doors.filter((_, i) => i !== idx) }); store.setUI({ selection: null }); }
  deleteWindow(idx) { store.setConfig({ windows: this.config.windows.filter((_, i) => i !== idx) }); store.setUI({ selection: null }); }
  deleteEntity(idx) { store.setConfig({ entities: this.config.entities.filter((_, i) => i !== idx) }); store.setUI({ selection: null }); }
}
customElements.define('properties-panel', PropertiesPanel);
