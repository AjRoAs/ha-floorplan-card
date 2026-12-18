import Konva from 'konva';
import { store } from '../../state/editor-store.js';

const MASK_EXTENT = 100000;

/**
 * Room isolation mask: dims everything outside `ui.isolatedRoomId` and outlines the room.
 * Lives on its own layer so the `destination-out` cut-out only punches through the mask.
 */
export class IsolationLayer {
  constructor(stage) {
    this.layer = new Konva.Layer({ listening: false });
    stage.add(this.layer);
    this._lastHash = null;
    this._onStoreChange = () => this.render();
    store.addEventListener('change', this._onStoreChange);
    this.render();
  }

  render() {
    const { ui, config } = store.getState();
    const id = ui.isolatedRoomId;
    const room = id ? config.rooms.find((r) => r.id === id) : null;
    // Room deleted or on another floor: leave isolation instead of masking everything
    if (id && !room) {
      store.setUI({ isolatedRoomId: null });
      return;
    }
    const hash = room ? `${id}|${store.configRevision}` : '';
    if (hash === this._lastHash) return;
    this._lastHash = hash;

    this.layer.destroyChildren();
    if (room?.points?.length >= 3) {
      const points = room.points.flat();
      this.layer.add(new Konva.Rect({
        x: -MASK_EXTENT, y: -MASK_EXTENT, width: MASK_EXTENT * 2, height: MASK_EXTENT * 2,
        fill: 'rgba(8, 10, 16, 0.68)',
      }));
      this.layer.add(new Konva.Line({ points, closed: true, fill: '#000', globalCompositeOperation: 'destination-out' }));
      this.layer.add(new Konva.Line({
        points, closed: true, stroke: '#38bdf8', strokeWidth: 2, dash: [8, 5], strokeScaleEnabled: false,
      }));
    }
    this.layer.batchDraw();
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this.layer.destroy();
  }
}
