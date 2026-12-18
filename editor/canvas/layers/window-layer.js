import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { WALL_THICKNESS_2D, WINDOW_WIDTH } from '../../constants.js';
import { renderWindowKonva } from '../../utils/graphics-konva.js';

export class WindowLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    this._lastHash = null;

    this._onStoreChange = (e) => {
      const { type, keys } = e.detail || {};
      if (type === 'ui') {
        this.render();
        return;
      }
      if (type === 'config' && (!keys || keys.some((k) => ['windows', 'floors'].includes(k)))) {
        this.render();
      }
    };
    store.addEventListener('change', this._onStoreChange);

    this.render();
  }

  render() {
    const { windows } = store.getState().config;
    const { selection, multiSelection, layerVisibility } = store.getState().ui;

    const isVisible = layerVisibility?.openings !== false;
    this.group.visible(isVisible);
    if (!isVisible) {
      this._lastHash = null;
      this._layer.batchDraw();
      return;
    }

    const rev = store.configRevision;
    const multiHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const currentHash = `${rev}|${selection?.type}-${selection?.index}|${multiHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    (windows || []).forEach((window_, index) => {
      const isSelected = selection?.type === 'window' && selection?.index === index;
      const isMulti = (multiSelection || []).some((s) => s.type === 'window' && s.index === index);
      const w = window_.w || WINDOW_WIDTH;
      const h = WALL_THICKNESS_2D;
      const type = window_.window_type || 'standard';
      const stroke = isSelected ? '#3b82f6' : isMulti ? '#f59e0b' : '#5f9ea0';
      const strokeWidth = isSelected ? 3 : isMulti ? 2.5 : 1;

      const winGroup = new Konva.Group({ x: window_.x, y: window_.z, rotation: window_.rot ?? 0 });
      this.group.add(winGroup);

      renderWindowKonva(winGroup, type, w, h, { stroke, strokeWidth });
    });

    this._layer.batchDraw();
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this.group.destroy();
  }
}
