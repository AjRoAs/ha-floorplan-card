import { WallPlacementTool } from './wall-placement-tool.js';

export class WindowTool extends WallPlacementTool {
  constructor(stage, layer) {
    super(stage, layer, {
      highlightColor: 'cyan',
      configKey: 'windows',
      createItem: (point, wall) => ({
        x: Math.round(point.x),
        z: Math.round(point.y),
        w: 150,
        h: 120,
        y: 90,
        rot: wall.rotation,
        entities: []
      })
    });
  }
}
