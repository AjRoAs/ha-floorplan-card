import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { snapToGridIfEnabled } from '../utils/snap.js';

/** Constrain point to angle from last vertex (degrees: 15, 45, 90) */
function snapPointToAngle(last, cursor, angleStepDeg) {
  if (!angleStepDeg || angleStepDeg <= 0) return cursor;
  const dx = cursor.x - last[0];
  const dy = cursor.y - last[1];
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return cursor;
  let angle = Math.atan2(dy, dx) * 180 / Math.PI;
  if (angle < 0) angle += 360;
  const snapped = Math.round(angle / angleStepDeg) * angleStepDeg;
  const rad = (snapped % 360) * Math.PI / 180;
  return {
    x: last[0] + dist * Math.cos(rad),
    y: last[1] + dist * Math.sin(rad)
  };
}

const COLOR_PALETTE = [
  '#e2e8f0', '#dbeafe', '#fce7f3', '#fef3c7', 
  '#d1fae5', '#ede9fe', '#fee2e2', '#cffafe'
];

export class RoomTool {
  constructor(stage, layer) {
    this.stage = stage;
    this.layer = layer;
    this.vertices = [];
    this.tempShapes = [];
    this.colorIndex = 0;
    this.isActive = false;
    
    this.handleClick = this.handleClick.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleDblClick = this.handleDblClick.bind(this);
  }
  
  activate() {
    this.isActive = true;
    this.stage.on('click', this.handleClick);
    this.stage.on('mousemove', this.handleMouseMove);
    this.stage.on('dblclick', this.handleDblClick);
    document.addEventListener('keydown', this.handleKeyDown);
  }
  
  deactivate() {
    this.isActive = false;
    this.stage.off('click', this.handleClick);
    this.stage.off('mousemove', this.handleMouseMove);
    this.stage.off('dblclick', this.handleDblClick);
    document.removeEventListener('keydown', this.handleKeyDown);
    this.clearTemp();
  }
  
  handleClick(e) {
    if (!this.isActive || e.evt.button !== 0) return;
    
    const pos = this.stage.getPointerPosition();
    let pt = { x: pos.x, y: pos.y };
    if (this.vertices.length >= 1) {
      const angleSnap = store.getState().ui.angleSnap || 0;
      pt = snapPointToAngle(this.vertices[this.vertices.length - 1], pt, angleSnap);
    }
    const snapped = snapToGridIfEnabled(pt, store);
    const point = [snapped.x, snapped.y];
    
    // Check if clicking near first vertex to close
    if (this.vertices.length >= 3) {
      const first = this.vertices[0];
      const dist = Math.hypot(point[0] - first[0], point[1] - first[1]);
      if (dist < 15) {
        this.closePolygon();
        return;
      }
    }
    
    this.vertices.push(point);
    this.drawTemp();
  }
  
  handleMouseMove() {
    if (!this.isActive || this.vertices.length === 0) return;
    this.drawTemp();
  }
  
  handleDblClick() {
    if (this.vertices.length >= 3) {
      this.closePolygon();
    }
  }
  
  handleKeyDown(e) {
    if (e.key === 'Escape') {
      this.clearTemp();
      this.vertices = [];
    }
    if (e.key === 'Enter' && this.vertices.length >= 3) {
      this.closePolygon();
    }
  }
  
  drawTemp() {
    this.clearTemp();
    
    // Draw vertices
    this.vertices.forEach((v, i) => {
      const circle = new Konva.Circle({
        x: v[0], y: v[1], radius: 6,
        fill: i === 0 ? '#10b981' : '#ef4444',
        stroke: 'white', strokeWidth: 2
      });
      this.tempShapes.push(circle);
      this.layer.add(circle);
    });
    
    // Draw lines between vertices
    if (this.vertices.length > 1) {
      const points = this.vertices.flat();
      const line = new Konva.Line({
        points, stroke: '#3b82f6', strokeWidth: 2
      });
      this.tempShapes.push(line);
      this.layer.add(line);
    }
    
    // Draw dashed line from last to cursor (with angle snap preview)
    if (this.vertices.length > 0) {
      const last = this.vertices[this.vertices.length - 1];
      const pos = this.stage.getPointerPosition();
      let preview = { x: pos.x, y: pos.y };
      const angleSnap = store.getState().ui.angleSnap || 0;
      if (angleSnap > 0) preview = snapPointToAngle(last, preview, angleSnap);
      preview = snapToGridIfEnabled(preview, store);
      const dashed = new Konva.Line({
        points: [last[0], last[1], preview.x, preview.y],
        stroke: '#6b7280', strokeWidth: 1,
        dash: [5, 5]
      });
      this.tempShapes.push(dashed);
      this.layer.add(dashed);
    }
    
    // Draw polygon fill if enough vertices
    if (this.vertices.length >= 3) {
      const poly = new Konva.Line({
        points: this.vertices.flat(),
        fill: 'rgba(59, 130, 246, 0.2)',
        closed: true
      });
      this.tempShapes.push(poly);
      this.layer.add(poly);
    }
    
    this.layer.batchDraw();
  }
  
  clearTemp() {
    this.tempShapes.forEach(s => s.destroy());
    this.tempShapes = [];
  }
  
  closePolygon() {
    const name = prompt('Room name:', `Room ${store.getState().config.rooms.length + 1}`);
    if (!name) {
      this.clearTemp();
      this.vertices = [];
      return;
    }
    
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const color = COLOR_PALETTE[this.colorIndex % COLOR_PALETTE.length];
    this.colorIndex++;
    
    const room = {
      id,
      name,
      color,
      points: this.vertices.map(v => [Math.round(v[0]), Math.round(v[1])]),
      open_walls: []
    };
    
    const rooms = [...store.getState().config.rooms, room];
    store.setConfig({ rooms });
    
    this.clearTemp();
    this.vertices = [];
    store.setActiveTool('select');
  }
}
