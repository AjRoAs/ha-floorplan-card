import { WallPlacementTool } from './wall-placement-tool.js';

export class DoorTool extends WallPlacementTool {
  constructor(stage, layer) {
    super(stage, layer, {
      highlightColor: 'yellow',
      configKey: 'doors',
      createItem: (point, wall) => ({
        x: Math.round(point.x),
        z: Math.round(point.y),
        w: 90,
        h: 210,
        rot: wall.rotation,
        swing: 'in',
        entities: []
      })
    });
  }
}
