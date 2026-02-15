import Konva from 'konva';
import { store } from '../state/editor-store.js';

export class SelectTool {
  constructor(stage, layer) {
    this.stage = stage;
    this.layer = layer;
    this.isActive = false;
    this.isDragging = false;
    this.dragStart = null;
    this.selectedRoom = null;
    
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
    if (!this.isActive) return;
    
    const pos = this.stage.getPointerPosition();
    const rooms = store.getState().config.rooms;
    
    // Find clicked room
    for (const room of rooms) {
      if (this.pointInPolygon(pos, room.points)) {
        this.selectedRoom = room;
        this.isDragging = true;
        this.dragStart = pos;
        store.setUI({ 
          selection: { type: 'room', id: room.id } 
        });
        return;
      }
    }
    
    // Clicked empty space - deselect
    this.selectedRoom = null;
    store.setUI({ selection: null });
  }
  
  handleMouseMove() {
    if (!this.isActive || !this.isDragging || !this.selectedRoom) return;
    
    const pos = this.stage.getPointerPosition();
    const dx = pos.x - this.dragStart.x;
    const dy = pos.y - this.dragStart.y;
    
    const updatedPoints = this.selectedRoom.points.map(p => [
      p[0] + dx, p[1] + dy
    ]);
    
    const rooms = store.getState().config.rooms.map(r => 
      r.id === this.selectedRoom.id 
        ? { ...r, points: updatedPoints }
        : r
    );
    
    store.setConfig({ rooms });
    this.dragStart = pos;
  }
  
  handleMouseUp() {
    this.isDragging = false;
  }
  
  handleKeyDown(e) {
    if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectedRoom) {
      const rooms = store.getState().config.rooms.filter(
        r => r.id !== this.selectedRoom.id
      );
      store.setConfig({ rooms });
      this.selectedRoom = null;
      store.setUI({ selection: null });
    }
  }
  
  pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i][0], yi = polygon[i][1];
      const xj = polygon[j][0], yj = polygon[j][1];
      
      const intersect = ((yi > point.y) !== (yj > point.y)) &&
        (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }
}
