import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { snapToGridIfEnabled } from '../../utils/snap.js';

export class RoomLayer {
  constructor(stage) {
    this.stage = stage;
    this.layer = new Konva.Layer();
    this.handlesLayer = null;
    stage.add(this.layer);
    
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config' || e.detail.type === 'ui') {
        this.render();
      }
    });
    
    this.render();
  }
  
  setHandlesLayer(layer) {
    this.handlesLayer = layer;
    this.render();
  }
  
  render() {
    const { rooms } = store.getState().config;
    const { selection } = store.getState().ui;
    
    this.layer.destroyChildren();
    if (this.handlesLayer) this.handlesLayer.destroyChildren();
    
    rooms.forEach(room => {
      const isSelected = selection?.type === 'room' && selection?.id === room.id;
      
      const poly = new Konva.Line({
        points: room.points.flat(),
        fill: room.color,
        stroke: isSelected ? '#3b82f6' : '#4b5563',
        strokeWidth: isSelected ? 3 : 2,
        closed: true,
        opacity: 0.8
      });
      
      this.layer.add(poly);
      
      const handleTargetLayer = this.handlesLayer || this.layer;
      if (isSelected) {
        room.points.forEach((p, i) => {
          const handle = new Konva.Circle({
            x: p[0], y: p[1], radius: 8,
            fill: '#3b82f6',
            stroke: 'white', strokeWidth: 2,
            draggable: true
          });
          
          handle.on('dragmove', () => {
            const flat = poly.points().slice();
            flat[i * 2] = handle.x();
            flat[i * 2 + 1] = handle.y();
            poly.points(flat);
            this.layer.batchDraw();
            if (this.handlesLayer) this.handlesLayer.batchDraw();
          });
          
          handle.on('dragend', () => {
            const { grid } = store.getState().ui;
            let newX = handle.x();
            let newY = handle.y();
            if (grid.snap) {
              const snapped = snapToGridIfEnabled({ x: newX, y: newY }, store);
              newX = snapped.x;
              newY = snapped.y;
            }
            const newPoints = room.points.map((pt, idx) =>
              idx === i ? [Math.round(newX), Math.round(newY)] : pt
            );
            const config = store.getState().config;
            store.setConfig({
              rooms: config.rooms.map(r =>
                r.id === room.id ? { ...r, points: newPoints } : r
              )
            });
          });
          
          handleTargetLayer.add(handle);
        });
      }
    });
    
    this.layer.batchDraw();
    if (this.handlesLayer) this.handlesLayer.batchDraw();
  }
}
