import Konva from 'konva';
import { store } from '../../state/editor-store.js';

// En vista 2D (planta) la ventana es una abertura en el muro: ancho = win.w, grosor = grosor del muro (como en la card)
const WALL_THICKNESS_2D = 15;

export class WindowLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config' || e.detail.type === 'ui') this.render();
    });
    
    this.render();
  }
  
  render() {
    const { windows } = store.getState().config;
    const { selection } = store.getState().ui;
    
    this.group.destroyChildren();
    
    windows.forEach((window_, index) => {
      const isSelected = selection?.type === 'window' && selection?.index === index;
      const w = window_.w || 150;
      const h = WALL_THICKNESS_2D;
      // Centro en (window_.x, window_.z); offset para rotar alrededor del centro (como la card)
      const rect = new Konva.Rect({
        x: window_.x,
        y: window_.z,
        offsetX: w / 2,
        offsetY: h / 2,
        width: w,
        height: h,
        fill: 'rgba(135, 206, 235, 0.5)',
        stroke: isSelected ? '#3b82f6' : '#5f9ea0',
        strokeWidth: isSelected ? 3 : 1,
        rotation: window_.rot ?? 0
      });
      
      this.group.add(rect);
    });
    
    this._layer.batchDraw();
  }
}
