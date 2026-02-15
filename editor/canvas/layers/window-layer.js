import Konva from 'konva';
import { store } from '../../state/editor-store.js';

export class WindowLayer {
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
    const { windows } = store.getState().config;
    const { selection } = store.getState().ui;
    
    this.layer.destroyChildren();
    
    windows.forEach((window_, index) => {
      const isSelected = selection?.type === 'window' && selection?.index === index;
      
      const rect = new Konva.Rect({
        x: window_.x - window_.w / 2,
        y: window_.z - window_.h / 2,
        width: window_.w,
        height: window_.h,
        fill: 'rgba(135, 206, 235, 0.5)',
        stroke: isSelected ? '#3b82f6' : '#5f9ea0',
        strokeWidth: isSelected ? 3 : 1,
        rotation: window_.rot
      });
      
      this.layer.add(rect);
    });
    
    this.layer.batchDraw();
  }
}
