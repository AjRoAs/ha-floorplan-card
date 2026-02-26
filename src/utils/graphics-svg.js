import { svg } from 'lit';
import { COLORS } from '../constants.js';
import { getDoorSymbol, getWindowSymbol } from './graphics.js';

// ─── Color Resolution ────────────────────────────────────────────────────────

/**
 * Convert a numeric hex color (0xRRGGBB) to a CSS hex string ("#RRGGBB").
 * Passes strings through unchanged.
 */
function toCssColor(value) {
  if (typeof value === 'number') {
    return '#' + value.toString(16).padStart(6, '0');
  }
  return value;
}

const DOOR_COLOR_MAP = {
  leaf: toCssColor(COLORS.DOOR_LEAF),
  leafStroke: toCssColor(COLORS.DOOR_STROKE),
  frame: toCssColor(COLORS.DOOR_FRAME),
  none: 'none',
};

const WINDOW_COLOR_MAP = {
  frame: toCssColor(COLORS.WINDOW_FRAME),
  sill: toCssColor(COLORS.WINDOW_SILL),
  glass: toCssColor(COLORS.WINDOW_GLASS),
  glassStroke: toCssColor(COLORS.WINDOW_GLASS_STROKE),
  none: 'none',
};

function resolveColor(token, colorMap) {
  if (!token || token === 'none') return 'none';
  return colorMap[token] ?? token;
}

// ─── Condition Evaluation ────────────────────────────────────────────────────

/**
 * Evaluates a condition string against state.
 * @param {string|undefined} condition - e.g., '!isOpen && swingOut'
 * @param {Object} state - { isOpen: boolean, swingOut: boolean }
 * @returns {boolean}
 */
export function evalCondition(condition, state) {
  if (!condition) return true;
  return condition.split('&&').map(s => s.trim()).every(part => {
    if (part.startsWith('!')) return !state[part.slice(1)];
    return !!state[part];
  });
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Renders door shapes as Lit SVG template.
 * @param {string} doorType - e.g., 'single', 'double'
 * @param {number} w - door width (cm)
 * @param {number} h - wall thickness (cm)
 * @param {boolean} isOpen
 * @param {boolean} swingOut
 * @returns {import('lit').TemplateResult}
 */
export function renderDoorSvg(doorType, w, h, isOpen, swingOut) {
  const shapes = getDoorSymbol(doorType, w, h);
  const state = { isOpen, swingOut };
  return _renderShapes(shapes, state, DOOR_COLOR_MAP);
}

/**
 * Renders window shapes as Lit SVG template.
 * @param {string} windowType
 * @param {number} w
 * @param {number} h
 * @returns {import('lit').TemplateResult}
 */
export function renderWindowSvg(windowType, w, h) {
  const shapes = getWindowSymbol(windowType, w, h);
  return _renderShapes(shapes, {}, WINDOW_COLOR_MAP);
}

// ─── Internal Rendering ─────────────────────────────────────────────────────

function _renderShapes(shapes, state, colorMap) {
  const filtered = shapes.filter(s => evalCondition(s.condition, state));
  return svg`${filtered.map(s => _renderShape(s, colorMap))}`;
}

function _renderShape(shape, colorMap) {
  const fill = resolveColor(shape.fill, colorMap);
  const stroke = resolveColor(shape.stroke, colorMap);
  const sw = shape.strokeWidth;
  const opacity = shape.opacity;
  const dash = shape.dash ? shape.dash.join(',') : '';

  switch (shape.type) {
    case 'rect':
      return svg`<rect x="${shape.x}" y="${shape.y}" width="${shape.w}" height="${shape.h}"
        fill="${fill}" stroke="${stroke}"
        stroke-width="${sw || 0}" stroke-dasharray="${dash}"
        opacity="${opacity ?? 1}" />`;

    case 'line':
      return svg`<line x1="${shape.x1}" y1="${shape.y1}" x2="${shape.x2}" y2="${shape.y2}"
        stroke="${stroke}" stroke-width="${sw || 1}"
        stroke-dasharray="${dash}" opacity="${opacity ?? 1}" />`;

    case 'arc':
      return svg`<path d="${_arcPath(shape.cx, shape.cy, shape.r, shape.startAngle, shape.endAngle)}"
        fill="${fill}" stroke="${stroke}"
        stroke-width="${sw || 1}" stroke-dasharray="${dash}"
        opacity="${opacity ?? 1}" />`;

    case 'polyline':
      return svg`<polyline points="${_pointsStr(shape.points)}" fill="none"
        stroke="${stroke}" stroke-width="${sw || 1}"
        stroke-linejoin="${shape.lineJoin || ''}" stroke-linecap="${shape.lineCap || ''}"
        opacity="${opacity ?? 1}" />`;

    case 'circle':
      return svg`<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}"
        fill="${fill}" stroke="${stroke}" />`;

    case 'polygon':
      return svg`<polygon points="${_pointsStr(shape.points)}"
        fill="${fill}" opacity="${opacity ?? 1}" />`;

    default:
      return svg``;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Convert flat points array [x1,y1,x2,y2,...] to SVG points string "x1,y1 x2,y2 ..."
 */
function _pointsStr(pts) {
  const pairs = [];
  for (let i = 0; i < pts.length; i += 2) {
    pairs.push(`${pts[i]},${pts[i + 1]}`);
  }
  return pairs.join(' ');
}

/**
 * Generate SVG arc path from center, radius, start/end angles (degrees).
 * 0° = right (3 o'clock), angles increase clockwise in screen coords.
 */
function _arcPath(cx, cy, r, startDeg, endDeg) {
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;
  const startX = cx + r * Math.cos(startRad);
  const startY = cy + r * Math.sin(startRad);
  const endX = cx + r * Math.cos(endRad);
  const endY = cy + r * Math.sin(endRad);
  const sweep = endDeg - startDeg;
  const largeArc = Math.abs(sweep) > 180 ? 1 : 0;
  const sweepFlag = sweep > 0 ? 1 : 0;
  return `M ${startX} ${startY} A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${endX} ${endY}`;
}
