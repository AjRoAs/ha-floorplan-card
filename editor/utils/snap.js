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

/** Snap angle (radians) to nearest step in degrees (e.g. 15, 45, 90) */
export function snapAngle(angleRad, stepDeg = 15) {
  const deg = (angleRad * 180 / Math.PI + 360) % 360;
  const snapped = Math.round(deg / stepDeg) * stepDeg;
  return (snapped % 360) * Math.PI / 180;
}
