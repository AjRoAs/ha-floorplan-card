import { svg } from 'lit';
import { COLORS } from '../../constants.js';
import { getDoorSymbol } from './doors.js';
import { getWindowSymbol } from './windows.js';
import { arcPath } from './arc.js';

// ─── Color Resolution ────────────────────────────────────────────────────────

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
  handle: toCssColor(COLORS.DOOR_HANDLE),
  threshold: COLORS.DOOR_THRESHOLD,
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
      return svg`<path d="${arcPath(shape.cx, shape.cy, shape.r, shape.startAngle, shape.endAngle)}"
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
        fill="${fill}" stroke="${stroke}" stroke-width="${sw || 0}" opacity="${opacity ?? 1}" />`;

    case 'polygon':
      return svg`<polygon points="${_pointsStr(shape.points)}"
        fill="${fill}" opacity="${opacity ?? 1}" />`;

    default:
      return svg``;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function _pointsStr(pts) {
  const pairs = [];
  for (let i = 0; i < pts.length; i += 2) {
    pairs.push(`${pts[i]},${pts[i + 1]}`);
  }
  return pairs.join(' ');
}

