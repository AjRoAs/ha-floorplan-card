import Konva from 'konva';
import { store } from '../../state/editor-store.js';

export class GridLayer {
  constructor(stage) {
    this.stage = stage;
    this.layer = new Konva.Layer({ listening: false });
    this.group = new Konva.Group();
    this.layer.add(this.group);
    stage.add(this.layer);

    this._lastDrawState = null;

    // Single lightweight Konva.Shape draws entire adaptive grid + origin axes in one pass
    this._shape = new Konva.Shape({
      listening: false,
      sceneFunc: (ctx) => this._drawScene(ctx),
    });
    this.group.add(this._shape);

    this._onStoreChange = (e) => {
      if (e.detail?.type === 'ui') {
        const ui = store.getState().ui;
        const key = `${ui.grid.visible}_${ui.grid.size}_${ui.zoom}_${stage.x()}_${stage.y()}`;
        if (key !== this._lastDrawState) {
          this._lastDrawState = key;
          this.draw();
        }
      }
    };
    store.addEventListener('change', this._onStoreChange);

    this.draw();
  }

  _drawScene(ctx) {
    const { grid } = store.getState().ui;
    if (!grid?.visible) return;

    const scaleX = Math.max(0.01, this.stage.scaleX() || 1);
    const scaleY = Math.max(0.01, this.stage.scaleY() || 1);
    const stageX = this.stage.x() || 0;
    const stageY = this.stage.y() || 0;
    const width = this.stage.width();
    const height = this.stage.height();

    const xMin = -stageX / scaleX;
    const xMax = (-stageX + width) / scaleX;
    const yMin = -stageY / scaleY;
    const yMax = (-stageY + height) / scaleY;

    // Guard against invalid/negative gridSize and apply LOD when zoomed out
    let step = Math.max(1, Number(grid.size) || 10);
    while (step * scaleX < 8 && step < 10000) {
      step *= step < 50 ? 2 : 5;
    }
    const majorStep = step * 5;

    const xStart = Math.floor(xMin / step) * step;
    const xEnd = Math.ceil(xMax / step) * step;
    const yStart = Math.floor(yMin / step) * step;
    const yEnd = Math.ceil(yMax / step) * step;

    const invScale = 1 / scaleX;

    // Minor lines
    ctx.beginPath();
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = invScale;
    for (let x = xStart; x <= xEnd; x += step) {
      if (Math.abs(x % majorStep) < 0.001) continue;
      ctx.moveTo(x, yStart);
      ctx.lineTo(x, yEnd);
    }
    for (let y = yStart; y <= yEnd; y += step) {
      if (Math.abs(y % majorStep) < 0.001) continue;
      ctx.moveTo(xStart, y);
      ctx.lineTo(xEnd, y);
    }
    ctx.stroke();

    // Major lines
    ctx.beginPath();
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = invScale;
    for (let x = Math.floor(xMin / majorStep) * majorStep; x <= xEnd; x += majorStep) {
      if (Math.abs(x) < 0.001) continue;
      ctx.moveTo(x, yStart);
      ctx.lineTo(x, yEnd);
    }
    for (let y = Math.floor(yMin / majorStep) * majorStep; y <= yEnd; y += majorStep) {
      if (Math.abs(y) < 0.001) continue;
      ctx.moveTo(xStart, y);
      ctx.lineTo(xEnd, y);
    }
    ctx.stroke();

    // Origin axes (X=0, Z=0) for spatial orientation
    if (0 >= xStart && 0 <= xEnd) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
      ctx.lineWidth = 1.5 * invScale;
      ctx.moveTo(0, yStart);
      ctx.lineTo(0, yEnd);
      ctx.stroke();
    }
    if (0 >= yStart && 0 <= yEnd) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.lineWidth = 1.5 * invScale;
      ctx.moveTo(xStart, 0);
      ctx.lineTo(xEnd, 0);
      ctx.stroke();
    }
  }

  draw() {
    const { grid } = store.getState().ui;
    this.group.visible(Boolean(grid?.visible));
    this.layer.batchDraw();
  }

  destroy() {
    store.removeEventListener('change', this._onStoreChange);
    this.layer.destroy();
  }
}
