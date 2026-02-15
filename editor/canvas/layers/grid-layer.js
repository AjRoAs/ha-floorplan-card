import Konva from 'konva';
import { store } from '../../state/editor-store.js';

export class GridLayer {
  constructor(stage) {
    this.stage = stage;
    this.layer = new Konva.Layer({ listening: false });
    this.group = new Konva.Group();
    this.layer.add(this.group);
    stage.add(this.layer);
    
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'ui') {
        this.draw();
      }
    });
    
    this.draw();
  }
  
  draw() {
    const { grid, zoom, pan } = store.getState().ui;
    
    if (!grid.visible) {
      this.group.visible(false);
      this.layer.batchDraw();
      return;
    }
    
    this.group.visible(true);
    this.group.destroyChildren();
    
    const gridSize = grid.size * zoom;
    const width = this.stage.width();
    const height = this.stage.height();
    
    const offsetX = pan.x % gridSize;
    const offsetY = pan.y % gridSize;
    
    // Vertical lines
    for (let x = offsetX; x < width; x += gridSize) {
      const isMajor = Math.round((x - pan.x) / gridSize) % 5 === 0;
      this.group.add(new Konva.Line({
        points: [x, 0, x, height],
        stroke: isMajor ? '#444' : '#333',
        strokeWidth: 1
      }));
    }
    
    // Horizontal lines
    for (let y = offsetY; y < height; y += gridSize) {
      const isMajor = Math.round((y - pan.y) / gridSize) % 5 === 0;
      this.group.add(new Konva.Line({
        points: [0, y, width, y],
        stroke: isMajor ? '#444' : '#333',
        strokeWidth: 1
      }));
    }
    
    this.layer.batchDraw();
  }
}
