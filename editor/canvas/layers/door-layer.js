import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { WALL_THICKNESS_2D } from '../../constants.js';

export class DoorLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    this._lastHash = null;

    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config' || e.detail.type === 'ui') this.render();
    });

    this.render();
  }

  render() {
    const { doors } = store.getState().config;
    const { selection, multiSelection, layerVisibility } = store.getState().ui;

    const isVisible = layerVisibility?.openings !== false;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null; // force re-render when made visible again
      this._layer.batchDraw();
      return;
    }

    // Dirty flag: only re-render if doors data or selection changed
    const multiHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const currentHash = `${doors.map((d, i) => `${i}-${d.x}-${d.z}-${d.w}-${d.rot}-${d.swing}`).join('|')}|${selection?.type}-${selection?.index}|${multiHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    doors.forEach((door, index) => {
      const isSelected = selection?.type === 'door' && selection?.index === index;
      const isMulti = (multiSelection || []).some(s => s.type === 'door' && s.index === index);
      const w = door.w || 90;
      const h = WALL_THICKNESS_2D;
      const rot = door.rot ?? 0;
      // Centro en (door.x, door.z); offset para que la rotación sea alrededor del centro (como la card)
      const rect = new Konva.Rect({
        x: door.x,
        y: door.z,
        offsetX: w / 2,
        offsetY: h / 2,
        width: w,
        height: h,
        fill: '#8B4513',
        stroke: isSelected ? '#3b82f6' : (isMulti ? '#f59e0b' : '#654321'),
        strokeWidth: isSelected ? 3 : (isMulti ? 2.5 : 1),
        rotation: rot
      });

      this.group.add(rect);

      // Arco de swing: como en la card — "in" = arco arriba-derecha (270°), "out" = arco abajo-derecha (0°)
      const arc = new Konva.Arc({
        x: door.x,
        y: door.z,
        innerRadius: 0,
        outerRadius: w,
        angle: 90,
        fill: 'rgba(139, 69, 19, 0.2)',
        rotation: rot + (door.swing === 'out' ? 0 : 270)
      });

      this.group.add(arc);
    });

    this._layer.batchDraw();
  }
}
