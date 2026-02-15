import Konva from 'konva';
import { store } from '../../state/editor-store.js';

export class RoomLayer {
  constructor(stage) {
    this.stage = stage;
    this.layer = new Konva.Layer();
    this.rooms = new Map();
    stage.add(this.layer);
    
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config') {
        this.render();
      }
    });
    
    this.render();
  }
  
  render() {
    const { rooms } = store.getState().config;
    const { selection } = store.getState().ui;
    
    // Clear existing
    this.rooms.forEach(shape => shape.destroy());
    this.rooms.clear();
    
    rooms.forEach(room => {
      const isSelected = selection?.type === 'room' && selection?.id === room.id;
      
      // Draw polygon
      const poly = new Konva.Line({
        points: room.points.flat(),
        fill: room.color,
        stroke: isSelected ? '#3b82f6' : '#4b5563',
        strokeWidth: isSelected ? 3 : 2,
        closed: true,
        opacity: 0.8
      });
      
      this.layer.add(poly);
      this.rooms.set(room.id, poly);
      
      // Draw vertex handles if selected
      if (isSelected) {
        room.points.forEach((p, i) => {
          const handle = new Konva.Circle({
            x: p[0], y: p[1], radius: 5,
            fill: '#3b82f6',
            stroke: 'white', strokeWidth: 2,
            draggable: true
          });
          this.layer.add(handle);
        });
      }
    });
    
    this.layer.batchDraw();
  }
}
