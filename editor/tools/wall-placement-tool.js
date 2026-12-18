import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { findNearestWall } from '../utils/wall-detector.js';
import { snapToGridIfEnabled } from '../utils/snap.js';
import { stageToContent } from '../utils/geometry.js';

export class WallPlacementTool {
  constructor(stage, layer, options = {}) {
    this.stage = stage;
    this.layer = layer;
    this.isActive = false;
    this.highlight = null;
    this.highlightColor = options.highlightColor || 'yellow';
    this.createItem = options.createItem;
    this.configKey = options.configKey;

    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleClick = this.handleClick.bind(this);
  }

  activate() {
    this.isActive = true;
    this.stage.on('mousemove', this.handleMouseMove);
    this.stage.on('click', this.handleClick);
  }

  deactivate() {
    this.isActive = false;
    this.stage.off('mousemove', this.handleMouseMove);
    this.stage.off('click', this.handleClick);
    this.clearHighlight();
  }

  handleMouseMove() {
    if (!this.isActive) return;
    if (store.getState().ui.layerLocked?.openings) return;

    const pos = stageToContent(this.stage);
    if (!pos) return;
    const rooms = store.getState().config.rooms;
    const wall = findNearestWall(rooms, pos, 30 / Math.max(this.stage.scaleX(), 0.25));

    if (wall) {
      this.showHighlight(wall);
    } else {
      this.clearHighlight();
    }
  }

  showHighlight(wall) {
    this.clearHighlight();
    const invScale = 1 / Math.max(this.stage.scaleX(), 0.1);
    const p = wall.projectedPoint;
    this.highlight = new Konva.Circle({
      x: p.x,
      y: p.y,
      radius: 8 * invScale,
      fill: this.highlightColor,
      opacity: 0.55,
      listening: false,
    });

    this.layer.add(this.highlight);
    this.layer.batchDraw();
  }

  clearHighlight() {
    if (this.highlight) {
      this.highlight.destroy();
      this.highlight = null;
      this.layer.batchDraw();
    }
  }

  handleClick() {
    if (!this.isActive) return;
    if (store.getState().ui.layerLocked?.openings) return;

    const pos = stageToContent(this.stage);
    if (!pos) return;
    const rooms = store.getState().config.rooms;
    const angleSnap = store.getState().ui.angleSnap || 0;
    const wall = findNearestWall(rooms, pos, 30 / Math.max(this.stage.scaleX(), 0.25), angleSnap);

    if (!wall) return;

    const p = snapToGridIfEnabled(wall.projectedPoint, store);
    const item = this.createItem({ x: p.x, y: p.y }, wall);

    const config = store.getState().config;
    store.pushHistory();
    const items = [...config[this.configKey], item];
    store.setConfig({ [this.configKey]: items });
    store.setActiveTool('select');
  }
}
