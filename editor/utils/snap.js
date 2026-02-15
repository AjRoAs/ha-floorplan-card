import { store } from '../state/editor-store.js';

export function snapToGrid(point, gridSize) {
  return {
    x: Math.round(point.x / gridSize) * gridSize,
    y: Math.round(point.y / gridSize) * gridSize
  };
}

export function snapToGridIfEnabled(point, customStore = null) {
  const s = customStore || store;
  const { grid } = s.getState().ui;
  if (!grid.snap) return point;
  return snapToGrid(point, grid.size);
}
