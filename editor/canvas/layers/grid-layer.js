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

    store.addEventListener('change', (e) => {
      if (e.detail.type === 'ui') {
        // Only redraw when grid-relevant state changes (not mousePos, selection, etc.)
        const ui = store.getState().ui;
        const key = `${ui.grid.visible}_${ui.grid.size}_${ui.zoom}_${stage.x()}_${stage.y()}`;
        if (key !== this._lastDrawState) {
          this._lastDrawState = key;
          this.draw();
        }
      }
    });

    this.draw();
  }

  draw() {
    const { grid } = store.getState().ui;

    if (!grid.visible) {
      this.group.visible(false);
      this.layer.batchDraw();
      return;
    }

    this.group.visible(true);
    this.group.destroyChildren();

    // Misma coordenadas que el contenido (cm): área visible según stage scale/position
    const scaleX = this.stage.scaleX();
    const scaleY = this.stage.scaleY();
    const stageX = this.stage.x();
    const stageY = this.stage.y();
    const width = this.stage.width();
    const height = this.stage.height();

    const xMin = -stageX / scaleX;
    const xMax = (-stageX + width) / scaleX;
    const yMin = -stageY / scaleY;
    const yMax = (-stageY + height) / scaleY;

    const gridSize = grid.size; // paso en cm
    const xStart = Math.floor(xMin / gridSize) * gridSize;
    const xEnd = Math.ceil(xMax / gridSize) * gridSize;
    const yStart = Math.floor(yMin / gridSize) * gridSize;
    const yEnd = Math.ceil(yMax / gridSize) * gridSize;

    for (let x = xStart; x <= xEnd; x += gridSize) {
      const isMajor = Math.round(x / gridSize) % 5 === 0;
      this.group.add(new Konva.Line({
        points: [x, yStart, x, yEnd],
        stroke: isMajor ? '#444' : '#333',
        strokeWidth: 1
      }));
    }

    for (let y = yStart; y <= yEnd; y += gridSize) {
      const isMajor = Math.round(y / gridSize) % 5 === 0;
      this.group.add(new Konva.Line({
        points: [xStart, y, xEnd, y],
        stroke: isMajor ? '#444' : '#333',
        strokeWidth: 1
      }));
    }

    this.layer.batchDraw();
  }
}
