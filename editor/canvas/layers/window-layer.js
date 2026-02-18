import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { WALL_THICKNESS_2D } from '../../constants.js';

export class WindowLayer {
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
    const { windows } = store.getState().config;
    const { selection, multiSelection, layerVisibility } = store.getState().ui;

    const isVisible = layerVisibility?.openings !== false;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null; // force re-render when made visible again
      this._layer.batchDraw();
      return;
    }

    // Dirty flag: only re-render if windows data or selection changed
    const multiHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const currentHash = `${windows.map((w, i) => `${i}-${w.x}-${w.z}-${w.w}-${w.rot}`).join('|')}|${selection?.type}-${selection?.index}|${multiHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    windows.forEach((window_, index) => {
      const isSelected = selection?.type === 'window' && selection?.index === index;
      const isMulti = (multiSelection || []).some(s => s.type === 'window' && s.index === index);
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
        stroke: isSelected ? '#3b82f6' : (isMulti ? '#f59e0b' : '#5f9ea0'),
        strokeWidth: isSelected ? 3 : (isMulti ? 2.5 : 1),
        rotation: window_.rot ?? 0
      });

      this.group.add(rect);
    });

    this._layer.batchDraw();
  }
}
