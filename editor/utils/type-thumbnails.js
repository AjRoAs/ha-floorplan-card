import { svg } from 'lit';
import { renderDoorSvg, renderWindowSvg } from '../../src/assets/models2d/renderer.js';

// Thumbnail scale: a 60 cm opening in a 10 cm wall, with wall stubs on both sides for context
const W = 60;
const WALL = 10;
const SWING_TYPES = new Set(['single', 'double', 'swing-both']);

const wallStubs = svg`
  <rect x="${-W / 2 - 12}" y="${-WALL / 2}" width="12" height="${WALL}" fill="#64748b"/>
  <rect x="${W / 2}" y="${-WALL / 2}" width="12" height="${WALL}" fill="#64748b"/>
`;

/** Door type sprite, shown open (swing types) so the leaf/arc reads at a glance. */
export function doorThumb(type, swing = 'in') {
  const out = swing === 'out';
  // Frame the swing side; non-swing doors stay centred on the wall
  const viewBox = SWING_TYPES.has(type) ? (out ? `-44 -10 88 76` : `-44 -66 88 76`) : `-44 -38 88 76`;
  return svg`<svg viewBox="${viewBox}" aria-hidden="true">${wallStubs}${renderDoorSvg(type, W, WALL, SWING_TYPES.has(type), out)}</svg>`;
}

/** Window type sprite in its wall. */
export function windowThumb(type) {
  return svg`<svg viewBox="-44 -38 88 76" aria-hidden="true">${wallStubs}${renderWindowSvg(type, W, WALL)}</svg>`;
}
