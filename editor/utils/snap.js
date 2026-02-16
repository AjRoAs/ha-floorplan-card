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

/**
 * Smart snap: grid + axis alignment with sibling vertices in the same room.
 * @param {number} x - raw x
 * @param {number} y - raw y
 * @param {Array} siblings - [[x,z]...] other vertices to align to (exclude the dragged one)
 * @param {number} threshold - pixel distance to trigger axis snap (default 8)
 * @returns {{ x: number, y: number, guides: Array }} snapped point + guide lines to draw
 */
export function smartSnap(x, y, siblings = [], threshold = 8) {
  const { grid, angleSnap } = store.getState().ui;
  let sx = x, sy = y;
  const guides = []; // {axis:'x'|'y', value:number}

  // 1) Grid snap (always round to integer, grid alignment if enabled)
  if (grid.snap) {
    const g = snapToGrid({ x, y }, grid.size);
    sx = g.x;
    sy = g.y;
  } else {
    sx = Math.round(x);
    sy = Math.round(y);
  }

  // 2) Axis alignment with siblings (overrides grid if closer)
  let bestDx = threshold + 1, bestDy = threshold + 1;
  let alignX = null, alignY = null;

  for (const [px, pz] of siblings) {
    const dx = Math.abs(sx - px);
    const dy = Math.abs(sy - pz);
    if (dx < bestDx) { bestDx = dx; alignX = px; }
    if (dy < bestDy) { bestDy = dy; alignY = pz; }
  }

  if (alignX !== null && bestDx <= threshold) {
    sx = alignX;
    guides.push({ axis: 'x', value: alignX });
  }
  if (alignY !== null && bestDy <= threshold) {
    sy = alignY;
    guides.push({ axis: 'y', value: alignY });
  }

  return { x: sx, y: sy, guides };
}
