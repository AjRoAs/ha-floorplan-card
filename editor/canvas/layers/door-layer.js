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
    const currentHash = `${doors.map((d, i) => `${i}-${d.x}-${d.z}-${d.w}-${d.rot}-${d.swing}-${d.door_type}`).join('|')}|${selection?.type}-${selection?.index}|${multiHash}`;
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

      switch (type) {
        case 'double':
          this._drawDouble(doorGroup, w, h, door.swing, stroke, strokeWidth);
          break;
        case 'swing-both':
          this._drawSwingBoth(doorGroup, w, h, door.swing, stroke, strokeWidth);
          break;
        case 'folding':
          this._drawFolding(doorGroup, w, h, stroke, strokeWidth);
          break;
        case 'sliding':
          this._drawSliding(doorGroup, w, h, stroke, strokeWidth);
          break;
        case 'custom':
          this._drawCustom(doorGroup, w, h, stroke, strokeWidth);
          break;
        default: // 'single'
          this._drawSingle(doorGroup, w, h, door.swing, stroke, strokeWidth);
          break;
      }
    });

    this._layer.batchDraw();
  }

  /** Single: Rect + Arc (original behavior) */
  _drawSingle(group, w, h, swing, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: '#8B4513', stroke, strokeWidth
    }));
    group.add(new Konva.Arc({
      innerRadius: 0, outerRadius: w,
      angle: 90, fill: 'rgba(139, 69, 19, 0.2)',
      rotation: swing === 'out' ? 0 : 270
    }));
  }

  /** Double: Rect + two arcs (one per leaf, each radius w/2) */
  _drawDouble(group, w, h, swing, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: '#8B4513', stroke, strokeWidth
    }));
    // Left leaf arc (pivot at left edge)
    group.add(new Konva.Arc({
      x: -w / 2,
      innerRadius: 0, outerRadius: w / 2,
      angle: 90, fill: 'rgba(139, 69, 19, 0.2)',
      rotation: swing === 'out' ? 0 : 270
    }));
    // Right leaf arc (pivot at right edge)
    group.add(new Konva.Arc({
      x: w / 2,
      innerRadius: 0, outerRadius: w / 2,
      angle: 90, fill: 'rgba(139, 69, 19, 0.2)',
      rotation: swing === 'out' ? 90 : 180
    }));
  }

  /** Swing-both: Rect + primary solid arc + secondary dashed arc */
  _drawSwingBoth(group, w, h, swing, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: '#8B4513', stroke, strokeWidth
    }));
    // Primary arc (solid)
    group.add(new Konva.Arc({
      innerRadius: 0, outerRadius: w,
      angle: 90, fill: 'rgba(139, 69, 19, 0.2)',
      rotation: swing === 'out' ? 0 : 270
    }));
    // Secondary arc (dashed, low opacity — opposite swing direction)
    group.add(new Konva.Arc({
      innerRadius: 0, outerRadius: w,
      angle: 90, fill: 'rgba(139, 69, 19, 0.06)',
      stroke: '#654321', strokeWidth: 1,
      dash: [6, 4], opacity: 0.3,
      rotation: swing === 'out' ? 270 : 0
    }));
  }

  /** Folding: zigzag Line (W shape), no arc */
  _drawFolding(group, w, h, stroke, strokeWidth) {
    const amp = h * 1.5; // zigzag amplitude
    group.add(new Konva.Line({
      points: [
        -w / 2, 0,
        -w / 4, -amp,
        0, 0,
        w / 4, -amp,
        w / 2, 0
      ],
      stroke: '#8B4513', strokeWidth: strokeWidth + 1,
      lineJoin: 'round', lineCap: 'round'
    }));
    // Baseline rect (thin, shows the opening)
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: '#8B4513', stroke, strokeWidth,
      opacity: 0.4
    }));
  }

  /** Sliding: two overlapping Rects + Arrow, no arc */
  _drawSliding(group, w, h, stroke, strokeWidth) {
    // Back panel (slightly offset)
    group.add(new Konva.Rect({
      x: -w * 0.05,
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: '#8B4513', stroke, strokeWidth,
      opacity: 0.5
    }));
    // Front panel (slightly offset other direction)
    group.add(new Konva.Rect({
      x: w * 0.05,
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: '#8B4513', stroke, strokeWidth
    }));
    // Sliding direction arrow
    group.add(new Konva.Arrow({
      points: [-w / 3, -h * 1.5, w / 3, -h * 1.5],
      pointerLength: 6, pointerWidth: 6,
      fill: '#654321', stroke: '#654321', strokeWidth: 1.5
    }));
  }

  /** Custom: dashed Rect + diagonal Line, no arc */
  _drawCustom(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: '#8B4513', stroke, strokeWidth,
      dash: [5, 3]
    }));
    group.add(new Konva.Line({
      points: [-w / 2, -h / 2, w / 2, h / 2],
      stroke: '#654321', strokeWidth: 1
    }));
  }
}
