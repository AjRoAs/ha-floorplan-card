import Konva from 'konva';
import { store } from '../../state/editor-store.js';

export class DoorLayer {
  constructor(stage) {
    this.stage = stage;
    this.layer = new Konva.Layer();
    stage.add(this.layer);
    
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config') this.render();
    });
    
    this.render();
  }
  
  render() {
    const { doors } = store.getState().config;
    const { selection } = store.getState().ui;
    
    this.layer.destroyChildren();
    
    doors.forEach((door, index) => {
      const isSelected = selection?.type === 'door' && selection?.index === index;
      
      const rect = new Konva.Rect({
        x: door.x - door.w / 2,
        y: door.z - door.h / 2,
        width: door.w,
        height: door.h,
        fill: '#8B4513',
        stroke: isSelected ? '#3b82f6' : '#654321',
        strokeWidth: isSelected ? 3 : 1,
        rotation: door.rot
      });
      
      this.layer.add(rect);
      
      // Swing arc
      const arc = new Konva.Arc({
        x: door.x,
        y: door.z,
        innerRadius: 0,
        outerRadius: door.w,
        angle: 90,
        fill: 'rgba(139, 69, 19, 0.2)',
        rotation: door.rot + (door.swing === 'in' ? 0 : 90)
      });
      
      this.layer.add(arc);
    });
    
    this.layer.batchDraw();
  }
}
