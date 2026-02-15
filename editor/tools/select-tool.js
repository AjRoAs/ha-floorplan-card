import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { hitAny } from '../utils/hit-test.js';
import { snapToGridIfEnabled } from '../utils/snap.js';

export class SelectTool {
  constructor(stage, layer) {
    this.stage = stage;
    this.layer = layer;
    this.isActive = false;
    this.isDragging = false;
    this.dragStart = null;
    this.draggedSelection = null;
    
    this.handleMouseDown = this.handleMouseDown.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseUp = this.handleMouseUp.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }
  
  activate() {
    this.isActive = true;
    this.stage.on('mousedown', this.handleMouseDown);
    this.stage.on('mousemove', this.handleMouseMove);
    this.stage.on('mouseup', this.handleMouseUp);
    document.addEventListener('keydown', this.handleKeyDown);
  }
  
  deactivate() {
    this.isActive = false;
    this.stage.off('mousedown', this.handleMouseDown);
    this.stage.off('mousemove', this.handleMouseMove);
    this.stage.off('mouseup', this.handleMouseUp);
    document.removeEventListener('keydown', this.handleKeyDown);
  }
  
  handleMouseDown(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    
    const pos = this.stage.getPointerPosition();
    const config = store.getState().config;
    const hit = hitAny(config, pos);
    
    if (hit) {
      // Don't start room drag when clicking on a vertex handle (let the handle receive the drag)
      if (hit.type === 'room') {
        const room = config.rooms.find(r => r.id === hit.id);
        if (room && this._isClickOnVertex(room, pos)) {
          store.setUI({ selection: hit });
          return;
        }
      }
      this.draggedSelection = hit;
      this.isDragging = true;
      this.dragStart = { ...pos };
      store.setUI({ selection: hit });
      return;
    }
    
    store.setUI({ selection: null });
  }
  
  _isClickOnVertex(room, pos, radius = 14) {
    return room.points.some(p => Math.hypot(pos.x - p[0], pos.y - p[1]) <= radius);
  }
  
  handleMouseMove() {
    if (!this.isActive || !this.isDragging || !this.dragStart) return;
    
    const pos = this.stage.getPointerPosition();
    const dx = pos.x - this.dragStart.x;
    const dy = pos.y - this.dragStart.y;
    const config = store.getState().config;
    
    if (this.draggedSelection.type === 'room') {
      const room = config.rooms.find(r => r.id === this.draggedSelection.id);
      if (!room) return;
      const updatedPoints = room.points.map(p => [p[0] + dx, p[1] + dy]);
      store.setConfig({
        rooms: config.rooms.map(r =>
          r.id === room.id ? { ...r, points: updatedPoints } : r
        )
      });
    } else if (this.draggedSelection.type === 'door') {
      const doors = [...config.doors];
      const d = doors[this.draggedSelection.index];
      doors[this.draggedSelection.index] = { ...d, x: d.x + dx, z: d.z + dy };
      store.setConfig({ doors });
    } else if (this.draggedSelection.type === 'window') {
      const windows = [...config.windows];
      const w = windows[this.draggedSelection.index];
      windows[this.draggedSelection.index] = { ...w, x: w.x + dx, z: w.z + dy };
      store.setConfig({ windows });
    } else if (this.draggedSelection.type === 'entity') {
      const entities = [...config.entities];
      const entity = entities[this.draggedSelection.index];
      const room = config.rooms.find(r => r.id === entity.room);
      if (!room) return;
      entity.x = Math.round(entity.x + dx);
      entity.z = Math.round(entity.z + dy);
      store.setConfig({ entities });
    }
    
    this.dragStart = { x: pos.x, y: pos.y };
  }
  
  handleMouseUp() {
    if (this.isDragging && this.draggedSelection) {
      const { grid } = store.getState().ui;
      if (grid.snap) {
        if (this.draggedSelection.type === 'room') {
          const config = store.getState().config;
          const room = config.rooms.find(r => r.id === this.draggedSelection.id);
          if (room) {
            const snappedPoints = room.points.map(p => {
              const s = snapToGridIfEnabled({ x: p[0], y: p[1] }, store);
              return [Math.round(s.x), Math.round(s.y)];
            });
            store.setConfig({
              rooms: config.rooms.map(r =>
                r.id === room.id ? { ...r, points: snappedPoints } : r
              )
            });
          }
        } else if (this.draggedSelection.type === 'door') {
          const config = store.getState().config;
          const d = config.doors[this.draggedSelection.index];
          const s = snapToGridIfEnabled({ x: d.x, y: d.z }, store);
          const doors = [...config.doors];
          doors[this.draggedSelection.index] = { ...d, x: Math.round(s.x), z: Math.round(s.y) };
          store.setConfig({ doors });
        } else if (this.draggedSelection.type === 'window') {
          const config = store.getState().config;
          const w = config.windows[this.draggedSelection.index];
          const s = snapToGridIfEnabled({ x: w.x, y: w.z }, store);
          const windows = [...config.windows];
          windows[this.draggedSelection.index] = { ...w, x: Math.round(s.x), z: Math.round(s.y) };
          store.setConfig({ windows });
        } else if (this.draggedSelection.type === 'entity') {
          const config = store.getState().config;
          const entity = config.entities[this.draggedSelection.index];
          const room = config.rooms.find(r => r.id === entity.room);
          if (room) {
            const roomMinX = Math.min(...room.points.map(p => p[0]));
            const roomMinZ = Math.min(...room.points.map(p => p[1]));
            const absPos = { x: roomMinX + entity.x, y: roomMinZ + entity.z };
            const s = snapToGridIfEnabled(absPos, store);
            const entities = [...config.entities];
            entities[this.draggedSelection.index] = {
              ...entity,
              x: Math.round(s.x - roomMinX),
              z: Math.round(s.y - roomMinZ)
            };
            store.setConfig({ entities });
          }
        }
      }
    }
    this.isDragging = false;
    this.dragStart = null;
  }
  
  handleKeyDown(e) {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    const state = store.getState();
    const { selection } = state.ui;
    if (!selection) return;
    
    const config = state.config;
    
    switch (selection.type) {
      case 'room':
        store.setConfig({ rooms: config.rooms.filter(r => r.id !== selection.id) });
        break;
      case 'door':
        store.setConfig({ doors: config.doors.filter((_, i) => i !== selection.index) });
        break;
      case 'window':
        store.setConfig({ windows: config.windows.filter((_, i) => i !== selection.index) });
        break;
      case 'entity':
        const entityIndex = selection.index ?? config.entities.findIndex(e => e.entity_id === selection.id);
        if (entityIndex >= 0) {
          store.setConfig({ entities: config.entities.filter((_, i) => i !== entityIndex) });
        }
        break;
    }
    
    store.setUI({ selection: null });
    this.draggedSelection = null;
  }
}
