import { LitElement, html, css } from 'lit';
import { store } from '../state/editor-store.js';

export class PropertiesPanel extends LitElement {
  static styles = css`
    :host {
      display: block; padding: 16px; color: #e5e5e5; overflow-y: auto;
      scrollbar-width: thin; scrollbar-color: #444 transparent;
    }
    :host::-webkit-scrollbar { width: 6px; }
    :host::-webkit-scrollbar-track { background: transparent; }
    :host::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
    :host::-webkit-scrollbar-thumb:hover { background: #555; }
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
    .row-2col { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .hint { font-size: 11px; color: #555; margin-top: 4px; }
    .wall-info { padding: 8px 12px; background: #2a2a2a; border-radius: 4px; margin-top: 6px; cursor: pointer; transition: background 0.15s; }
    .wall-info:hover { background: #333; }
    .wall-info.active { background: #1e3a5f; border: 1px solid #3b82f6; }
    .wall-info-row { display: flex; justify-content: space-between; font-size: 12px; color: #aaa; margin: 2px 0; }
    .wall-info-label { color: #666; }
    .sub-panel { background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 12px; margin-bottom: 16px; }
    .sub-title { font-size: 11px; text-transform: uppercase; color: #60a5fa; margin-bottom: 8px; font-weight: 600; }
  `;

  static properties = {
    selection: { state: true },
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
    this._sync();
    store.addEventListener('change', (e) => {
      if (e.detail?.type === 'ui' && e.detail.mousePos !== undefined) return;
      this._sync();
    });
  }

  _sync() {
    const state = store.getState();
    this.selection = state.ui.selection;
    this.subSelection = state.ui.subSelection;
    this.multiSubSelection = state.ui.multiSubSelection || [];
    this.config = state.config;
    this.editPoints = state.ui.editPoints;
    this.bgImage = state.ui.backgroundImage;
    this.currentFloorIndex = state.ui.currentFloorIndex ?? 0;
    this.floors = state.config.floors || [];
  }

  shouldUpdate(changedProperties) {
    return changedProperties.has('selection') || changedProperties.has('subSelection')
      || changedProperties.has('multiSubSelection')
      || changedProperties.has('config') || changedProperties.has('editPoints')
      || changedProperties.has('bgImage') || changedProperties.has('floors')
      || changedProperties.has('currentFloorIndex');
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
    const bg = this.bgImage || {};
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

      ${this.floors.length > 1 ? html`
        <div class="section">
          <div class="section-title">Floor: ${this.floors[this.currentFloorIndex]?.name || `Piso ${this.currentFloorIndex}`}</div>
          <div class="field">
            <label>Name</label>
            <input .value="${this.floors[this.currentFloorIndex]?.name || ''}"
                   @change="${e => store.setFloorProperties(this.currentFloorIndex, { name: e.target.value })}" />
          </div>
          <div class="row-2col">
            <div class="field">
              <label>Elevation (cm)</label>
              <input type="number" .value="${this.floors[this.currentFloorIndex]?.elevation ?? 0}"
                     @change="${e => store.setFloorProperties(this.currentFloorIndex, { elevation: parseInt(e.target.value) || 0 })}" />
            </div>
            <div class="field">
              <label>Height (cm)</label>
              <input type="number" .value="${this.floors[this.currentFloorIndex]?.height ?? 300}"
                     @change="${e => store.setFloorProperties(this.currentFloorIndex, { height: parseInt(e.target.value) || 300 })}" />
            </div>
          </div>
        </div>
      ` : ''}

      ${bg.url ? html`
        <div class="section">
          <div class="section-title">Background Image</div>
          <div class="field">
            <label>Opacity</label>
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
              <span>Visible</span>
            </label>
          </div>
          <div class="field">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
              <input type="checkbox" .checked="${bg.locked !== false}"
                     @change="${() => store.setBackgroundImage({ locked: !bg.locked })}"
                     style="width:auto" />
              <span>Locked</span>
            </label>
            <div class="hint">${bg.locked ? 'Image is fixed. Uncheck to move/resize.' : 'Drag image to reposition. Drag corners to resize.'}</div>
          </div>
          <div class="row-2col">
            <div class="field">
              <label>X (cm)</label>
              <input type="number" .value="${bg.x ?? 0}"
                     @change="${e => store.setBackgroundImage({ x: parseInt(e.target.value) })}" />
            </div>
            <div class="field">
              <label>Y (cm)</label>
              <input type="number" .value="${bg.y ?? 0}"
                     @change="${e => store.setBackgroundImage({ y: parseInt(e.target.value) })}" />
            </div>
          </div>
          <div class="row-2col">
            <div class="field">
              <label>Scale</label>
              <input type="number" step="0.01" min="0.01"
                     .value="${(bg.scaleX ?? 1).toFixed(2)}"
                     @change="${e => { const s = parseFloat(e.target.value) || 1; store.setBackgroundImage({ scaleX: s, scaleY: s }); }}" />
            </div>
            <div class="field">
              <label>Rotation (°)</label>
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

      <div class="section">
        <div class="section-title">Room</div>
        <div class="field"><label>ID</label><div class="readonly-value">${room.id}</div></div>
        ${this.floors.length > 1 ? html`
          <div class="field">
            <label>Floor</label>
            <select .value="${this.currentFloorIndex}"
                    @change="${e => this._moveRoomToFloor(room.id, parseInt(e.target.value))}">
              ${this.floors.map((f, i) => html`
                <option value="${i}">${f.name || `Piso ${i}`}</option>
              `)}
            </select>
            <div class="hint">Move this room (with its entities) to another floor.</div>
          </div>
        ` : ''}
        <div class="field">
          <label>Name</label>
          <input .value="${room.name}" @change="${e => this.updateRoom(room.id, { name: e.target.value })}" />
        </div>
        <div class="field">
          <label>Color</label>
          <input type="color" class="color-input" .value="${room.color}" @change="${e => this.updateRoom(room.id, { color: e.target.value })}" />
        </div>
        <div class="field">
          <label>Dimensions</label>
          <div class="readonly-value">${widthCm} x ${depthCm} cm</div>
        </div>
      </div>

      ${this.editPoints ? this._renderPointsEditor(room) : ''}
      ${this._renderWallsList(room)}

      <button class="delete-btn" @click="${() => store.deleteSelection()}">Delete Room</button>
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
          <div class="sub-title">Vertex #${sub.index + 1}</div>
          <div class="row-2col">
            <div class="field">
              <label>X (cm)</label>
              <input type="number" .value="${pt[0]}" @change="${e => this.updateRoomPoint(room.id, sub.index, 0, parseInt(e.target.value, 10))}" />
            </div>
            <div class="field">
              <label>Z (cm)</label>
              <input type="number" .value="${pt[1]}" @change="${e => this.updateRoomPoint(room.id, sub.index, 1, parseInt(e.target.value, 10))}" />
            </div>
          </div>
          <div class="row-2col">
            <div class="field"><label>Wall before</label><div class="readonly-value">${wallBefore} cm</div></div>
            <div class="field"><label>Wall after</label><div class="readonly-value">${wallAfter} cm</div></div>
          </div>
          ${room.points.length > 3 ? html`
            <button class="delete-btn" style="margin-top:8px" @click="${() => this._deleteVertex(room.id, sub.index)}">Delete Vertex</button>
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
          <div class="sub-title">Wall #${sub.index + 1}</div>
          <div class="row-2col">
            <div class="field"><label>Length</label><div class="readonly-value">${len} cm</div></div>
            <div class="field"><label>Angle</label><div class="readonly-value">${normAngle}°</div></div>
          </div>
          <div class="row-2col">
            <div class="field"><label>From</label><div class="readonly-value">${a[0]}, ${a[1]}</div></div>
            <div class="field"><label>To</label><div class="readonly-value">${b[0]}, ${b[1]}</div></div>
          </div>
          <div class="field" style="margin-top:8px">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
              <input type="checkbox" .checked="${isOpen}"
                     @change="${() => this._toggleOpenWall(room.id, sub.index)}"
                     style="width:auto;accent-color:#ef4444" />
              <span>${isOpen ? 'Open wall (no physical wall)' : 'Closed wall'}</span>
            </label>
            <p class="hint">Open walls have no physical barrier (terraces, balconies, open-plan areas).</p>
          </div>
          <button class="delete-btn" style="margin-top:8px;background:#2563eb" @click="${() => this._addVertexOnWall(room.id, sub.index)}">Insert Vertex Here</button>
        </div>
      `;
    }
    return '';
  }

  _deleteVertex(roomId, index) {
    const config = store.getState().config;
    store.setConfig({
      rooms: config.rooms.map(r =>
        r.id === roomId ? { ...r, points: r.points.filter((_, i) => i !== index) } : r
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
    store.setConfig({
      rooms: config.rooms.map(r => r.id === roomId ? { ...r, points: newPoints } : r)
    });
    store.setUI({ subSelection: { kind: 'vertex', roomId, index: insertAt } });
  }

  _renderMultiSubPanel() {
    const items = this.multiSubSelection;
    const vertices = items.filter(s => s.kind === 'vertex');
    const walls = items.filter(s => s.kind === 'wall');
    return html`
      <div class="sub-panel" style="border-color:#f59e0b">
        <div class="sub-title" style="color:#f59e0b">Multi-Selection</div>
        <div style="font-size:12px;color:#ccc;margin-bottom:8px">
          ${vertices.length} vertices, ${walls.length} walls selected
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="delete-btn" style="margin:0;padding:6px 12px;font-size:12px;background:#dc2626;flex:1"
                  @click="${() => store.deleteMultiSubSelection()}">
            Delete Selected
          </button>
          <button class="delete-btn" style="margin:0;padding:6px 12px;font-size:12px;background:#444;flex:1"
                  @click="${() => store.clearMultiSubSelection()}">
            Clear Selection
          </button>
        </div>
        <p class="hint" style="margin-top:6px">Drag a selected handle to move all. Press Delete to remove.</p>
      </div>
    `;
  }

  _renderPointsEditor(room) {
    const sub = this.subSelection;
    return html`
      <div class="section">
        <div class="section-title">Vertices (${room.points.length})</div>
        <p class="hint">Click a handle to select. Dbl-click vertex=delete, dbl-click wall=add.</p>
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
        <div class="section-title">Walls (${pts.length})</div>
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
                <span class="wall-info-label">Wall #${i + 1}${isOpen ? ' (open)' : ''}</span>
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
    return html`
      <div class="section">
        <div class="section-title">Door</div>
        <div class="row-2col">
          <div class="field"><label>X (cm)</label><input type="number" .value="${door.x}" @change="${e => this.updateDoor(this.selection.index, { x: parseInt(e.target.value) })}" /></div>
          <div class="field"><label>Z (cm)</label><input type="number" .value="${door.z}" @change="${e => this.updateDoor(this.selection.index, { z: parseInt(e.target.value) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field"><label>Width</label><input type="number" .value="${door.w}" @change="${e => this.updateDoor(this.selection.index, { w: parseInt(e.target.value) })}" /></div>
          <div class="field"><label>Height</label><input type="number" .value="${door.h}" @change="${e => this.updateDoor(this.selection.index, { h: parseInt(e.target.value) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field"><label>Rotation</label><input type="number" .value="${door.rot ?? 0}" @change="${e => this.updateDoor(this.selection.index, { rot: parseInt(e.target.value) })}" /></div>
          <div class="field">
            <label>Swing</label>
            <select .value="${door.swing || 'in'}" @change="${e => this.updateDoor(this.selection.index, { swing: e.target.value })}">
              <option value="in">In</option><option value="out">Out</option>
            </select>
          </div>
        </div>
      </div>
      <button class="delete-btn" @click="${() => store.deleteSelection()}">Delete Door</button>
    `;
  }

  renderWindowProperties() {
    const w = this.config.windows[this.selection.index];
    if (!w) return this.renderGlobalConfig();
    return html`
      <div class="section">
        <div class="section-title">Window</div>
        <div class="row-2col">
          <div class="field"><label>X (cm)</label><input type="number" .value="${w.x}" @change="${e => this.updateWindow(this.selection.index, { x: parseInt(e.target.value) })}" /></div>
          <div class="field"><label>Z (cm)</label><input type="number" .value="${w.z}" @change="${e => this.updateWindow(this.selection.index, { z: parseInt(e.target.value) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field"><label>Width</label><input type="number" .value="${w.w}" @change="${e => this.updateWindow(this.selection.index, { w: parseInt(e.target.value) })}" /></div>
          <div class="field"><label>Height</label><input type="number" .value="${w.h}" @change="${e => this.updateWindow(this.selection.index, { h: parseInt(e.target.value) })}" /></div>
        </div>
        <div class="row-2col">
          <div class="field"><label>Rotation</label><input type="number" .value="${w.rot ?? 0}" @change="${e => this.updateWindow(this.selection.index, { rot: parseInt(e.target.value) })}" /></div>
          <div class="field"><label>Elevation</label><input type="number" .value="${w.y || 90}" @change="${e => this.updateWindow(this.selection.index, { y: parseInt(e.target.value) })}" /></div>
        </div>
      </div>
      <button class="delete-btn" @click="${() => store.deleteSelection()}">Delete Window</button>
    `;
  }

  renderEntityProperties() {
    const idx = this.config.entities.findIndex(e => e.entity_id === this.selection.id);
    const entity = this.config.entities[idx];
    if (!entity) return this.renderGlobalConfig();
    return html`
      <div class="section">
        <div class="section-title">Entity</div>
        <div class="field"><label>Entity ID</label><input .value="${entity.entity_id}" @change="${e => this.updateEntity(idx, { entity_id: e.target.value })}" /></div>
        <div class="field">
          <label>Type</label>
          <select .value="${entity.type}" @change="${e => this.updateEntity(idx, { type: e.target.value })}">
            <option value="light">Light</option><option value="sensor">Sensor</option>
            <option value="camera">Camera</option><option value="switch">Switch</option><option value="other">Other</option>
          </select>
        </div>
        <div class="row-2col">
          <div class="field"><label>X (rel, cm)</label><input type="number" .value="${entity.x}" @change="${e => this.updateEntity(idx, { x: parseInt(e.target.value) })}" /></div>
          <div class="field"><label>Z (rel, cm)</label><input type="number" .value="${entity.z}" @change="${e => this.updateEntity(idx, { z: parseInt(e.target.value) })}" /></div>
        </div>
        <div class="field"><label>Height offset</label><input type="number" step="0.1" .value="${entity.height_offset ?? 0.8}" @change="${e => this.updateEntity(idx, { height_offset: parseFloat(e.target.value) })}" /></div>
      </div>
      <button class="delete-btn" @click="${() => store.deleteSelection()}">Delete Entity</button>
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

    // Remove from current floor (working set)
    store.setConfig({
      rooms: config.rooms.filter(r => r.id !== roomId),
      entities: config.entities.filter(e => e.room !== roomId)
    });

    // Add to target floor
    const targetFloor = config.floors[targetFloorIndex];
    targetFloor.rooms = [...(targetFloor.rooms || []), room];
    targetFloor.entities = [...(targetFloor.entities || []), ...relatedEntities];

    store.setUI({ selection: null });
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
}
customElements.define('properties-panel', PropertiesPanel);
