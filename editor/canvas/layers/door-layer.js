import Konva from 'konva';
import { store } from '../../state/editor-store.js';
import { WALL_THICKNESS_2D } from '../../constants.js';
import { renderDoorKonva } from '../../utils/graphics-konva.js';

export class DoorLayer {
  constructor(parentLayer) {
    this.group = new Konva.Group();
    this._layer = parentLayer;
    parentLayer.add(this.group);
    this._lastHash = null;

    store.addEventListener('change', (e) => {
      const { type, keys } = e.detail;
      if (type === 'ui') { this.render(); return; }
      if (type === 'config' && (!keys || keys.some(k => ['doors', 'floors'].includes(k)))) this.render();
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

    // Dirty flag: use revision counter for config changes, include UI state separately
    const rev = store.configRevision;
    const multiHash = multiSelection?.length ? JSON.stringify(multiSelection) : '';
    const currentHash = `${rev}|${selection?.type}-${selection?.index}|${multiHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    doors.forEach((door, index) => {
      const isSelected = selection?.type === 'door' && selection?.index === index;
      const isMulti = (multiSelection || []).some(s => s.type === 'door' && s.index === index);
      const w = door.w || 90;
      const h = WALL_THICKNESS_2D;
      const rot = door.rot ?? 0;
      const type = door.door_type || 'single';
      const stroke = isSelected ? '#3b82f6' : (isMulti ? '#f59e0b' : '#654321');
      const strokeWidth = isSelected ? 3 : (isMulti ? 2.5 : 1);

      const doorGroup = new Konva.Group({ x: door.x, y: door.z, rotation: rot });
      this.group.add(doorGroup);

      renderDoorKonva(doorGroup, type, w, h, { swing: door.swing, stroke, strokeWidth });
    });

    this._layer.batchDraw();
  }
}
