import { store } from '../state/editor-store.js';
import { projectPointToSegment } from './geometry.js';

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

/**
 * Snap to walls of all rooms (rotated, inter-room aware)
 * Searches for nearest wall segments and projects point onto them
 * @param {number} x - current x
 * @param {number} y - current y
 * @param {Array} rooms - all rooms in config
 * @param {string} excludeRoomId - room ID to exclude (current room being edited)
 * @param {number} threshold - pixel distance to trigger snap (default 12)
 * @returns {Object} - {x, y, guides, snappedWall} or {x, y, guides: []}
 */
export function smartSnapToWalls(x, y, rooms = [], excludeRoomId = null, threshold = 12) {
  const point = { x, y };
  let bestDist = threshold + 1;
  let snappedPoint = null;
  let snappedWall = null;
  const guides = [];

  // Search all walls in all rooms (except current)
  for (const room of rooms) {
    if (excludeRoomId && room.id === excludeRoomId) continue;
    
    const pts = room.points;
    for (let i = 0; i < pts.length; i++) {
      const segStart = pts[i];
      const segEnd = pts[(i + 1) % pts.length];
      
      const proj = projectPointToSegment(point, segStart, segEnd);
      if (proj.distance < bestDist) {
        bestDist = proj.distance;
        snappedPoint = proj.point;
        snappedWall = { roomId: room.id, segmentIndex: i, segStart, segEnd, t: proj.t };
      }
    }
  }

  if (snappedPoint && bestDist <= threshold) {
    // Create guide line perpendicular to the wall
    const dx = snappedPoint.x - x;
    const dy = snappedPoint.y - y;
    if (Math.hypot(dx, dy) > 0.5) {
      // Perpendicular guide
      guides.push({
        axis: 'perpendicular',
        x: x, 
        y: y,
        targetX: snappedPoint.x,
        targetY: snappedPoint.y
      });
    }
    return { 
      x: Math.round(snappedPoint.x), 
      y: Math.round(snappedPoint.y), 
      guides,
      snappedWall 
    };
  }

  return { x: Math.round(x), y: Math.round(y), guides };
}

/**
 * Find nearby vertices from other rooms that could share a wall
 * @param {number} x
 * @param {number} y
 * @param {Array} rooms
 * @param {string} excludeRoomId
 * @param {number} threshold - pixel distance (default 15)
 * @returns {Array} - [{roomId, vertexIndex, point}...]
 */
export function findNearbySharedVertices(x, y, rooms = [], excludeRoomId = null, threshold = 15) {
  const point = { x, y };
  const nearby = [];

  for (const room of rooms) {
    if (excludeRoomId && room.id === excludeRoomId) continue;
    
    room.points.forEach((pt, idx) => {
      const dist = Math.hypot(pt[0] - x, pt[1] - y);
      if (dist <= threshold) {
        nearby.push({
          roomId: room.id,
          vertexIndex: idx,
          point: pt,
          distance: dist
        });
      }
    });
  }

  return nearby.sort((a, b) => a.distance - b.distance);
}
