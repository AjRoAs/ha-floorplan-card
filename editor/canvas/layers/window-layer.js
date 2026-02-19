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
    const currentHash = `${windows.map((w, i) => `${i}-${w.x}-${w.z}-${w.w}-${w.rot}-${w.window_type}`).join('|')}|${selection?.type}-${selection?.index}|${multiHash}`;
    if (this._lastHash === currentHash) return;
    this._lastHash = currentHash;

    this.group.destroyChildren();

    windows.forEach((window_, index) => {
      const isSelected = selection?.type === 'window' && selection?.index === index;
      const isMulti = (multiSelection || []).some(s => s.type === 'window' && s.index === index);
      const w = window_.w || 150;
      const h = WALL_THICKNESS_2D;
      const type = window_.window_type || 'standard';
      const stroke = isSelected ? '#3b82f6' : (isMulti ? '#f59e0b' : '#5f9ea0');
      const strokeWidth = isSelected ? 3 : (isMulti ? 2.5 : 1);

      const winGroup = new Konva.Group({ x: window_.x, y: window_.z, rotation: window_.rot ?? 0 });
      this.group.add(winGroup);

      switch (type) {
        case 'sliding':
          this._drawSliding(winGroup, w, h, stroke, strokeWidth);
          break;
        case 'picture':
          this._drawPicture(winGroup, w, h, stroke, strokeWidth);
          break;
        case 'picture-double':
          this._drawPictureDouble(winGroup, w, h, stroke, strokeWidth);
          break;
        case 'picture-triple':
          this._drawPictureTriple(winGroup, w, h, stroke, strokeWidth);
          break;
        case 'french':
          this._drawFrench(winGroup, w, h, stroke, strokeWidth);
          break;
        case 'full-wall':
          this._drawFullWall(winGroup, w, h, stroke, strokeWidth);
          break;
        case 'casement':
          this._drawCasement(winGroup, w, h, stroke, strokeWidth);
          break;
        case 'custom':
          this._drawCustom(winGroup, w, h, stroke, strokeWidth);
          break;
        default: // 'standard'
          this._drawStandard(winGroup, w, h, stroke, strokeWidth);
          break;
      }
    });

    this._layer.batchDraw();
  }

  /** Standard: single Rect (original behavior) */
  _drawStandard(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: 'rgba(135, 206, 235, 0.5)',
      stroke, strokeWidth
    }));
  }

  /** Sliding: two half-width Rects side by side + thin divider Line */
  _drawSliding(group, w, h, stroke, strokeWidth) {
    const halfW = w / 2;
    // Left pane
    group.add(new Konva.Rect({
      x: -halfW, y: -h / 2,
      width: halfW, height: h,
      fill: 'rgba(135, 206, 235, 0.5)',
      stroke, strokeWidth
    }));
    // Right pane
    group.add(new Konva.Rect({
      x: 0, y: -h / 2,
      width: halfW, height: h,
      fill: 'rgba(135, 206, 235, 0.5)',
      stroke, strokeWidth
    }));
    // Center divider
    group.add(new Konva.Line({
      points: [0, -h / 2, 0, h / 2],
      stroke: '#5f9ea0', strokeWidth: 2
    }));
  }

  /** Picture: single Rect with thicker stroke and stronger fill */
  _drawPicture(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: 'rgba(135, 206, 235, 0.8)',
      stroke, strokeWidth: Math.max(strokeWidth, 3)
    }));
  }

  /** Picture-double: Rect + vertical Line at center */
  _drawPictureDouble(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: 'rgba(135, 206, 235, 0.8)',
      stroke, strokeWidth: Math.max(strokeWidth, 3)
    }));
    group.add(new Konva.Line({
      points: [0, -h / 2, 0, h / 2],
      stroke: '#5f9ea0', strokeWidth: 2
    }));
  }

  /** Picture-triple: Rect + two vertical Lines at 1/3 and 2/3 */
  _drawPictureTriple(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: 'rgba(135, 206, 235, 0.8)',
      stroke, strokeWidth: Math.max(strokeWidth, 3)
    }));
    const third = w / 3;
    group.add(new Konva.Line({
      points: [-w / 2 + third, -h / 2, -w / 2 + third, h / 2],
      stroke: '#5f9ea0', strokeWidth: 2
    }));
    group.add(new Konva.Line({
      points: [-w / 2 + third * 2, -h / 2, -w / 2 + third * 2, h / 2],
      stroke: '#5f9ea0', strokeWidth: 2
    }));
  }

  /** French: Rect + two tiny Arcs at bottom corners */
  _drawFrench(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: 'rgba(135, 206, 235, 0.5)',
      stroke, strokeWidth
    }));
    const arcRadius = w / 6;
    // Left swing arc (pivot at left edge)
    group.add(new Konva.Arc({
      x: -w / 2,
      innerRadius: 0, outerRadius: arcRadius,
      angle: 45, fill: 'rgba(135, 206, 235, 0.2)',
      rotation: 315
    }));
    // Right swing arc (pivot at right edge)
    group.add(new Konva.Arc({
      x: w / 2,
      innerRadius: 0, outerRadius: arcRadius,
      angle: 45, fill: 'rgba(135, 206, 235, 0.2)',
      rotation: 180
    }));
  }

  /** Full-wall: Rect with thinner stroke and lower opacity fill */
  _drawFullWall(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: 'rgba(135, 206, 235, 0.2)',
      stroke, strokeWidth: 0.5
    }));
  }

  /** Casement: standard Rect + small Arc on one side */
  _drawCasement(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: 'rgba(135, 206, 235, 0.5)',
      stroke, strokeWidth
    }));
    // Swing arc (pivot at left edge)
    group.add(new Konva.Arc({
      x: -w / 2,
      innerRadius: 0, outerRadius: w / 4,
      angle: 60, fill: 'rgba(135, 206, 235, 0.2)',
      rotation: 300
    }));
  }

  /** Custom: dashed Rect + diagonal Line */
  _drawCustom(group, w, h, stroke, strokeWidth) {
    group.add(new Konva.Rect({
      offsetX: w / 2, offsetY: h / 2,
      width: w, height: h,
      fill: 'rgba(135, 206, 235, 0.5)',
      stroke, strokeWidth,
      dash: [5, 3]
    }));
    group.add(new Konva.Line({
      points: [-w / 2, -h / 2, w / 2, h / 2],
      stroke: '#5f9ea0', strokeWidth: 1
    }));
  }
}
