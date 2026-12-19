import Konva from 'konva';
import { getDoorSymbol, getWindowSymbol, arcPath } from '../../src/utils/graphics.js';
import { evalCondition } from '../../src/utils/graphics-svg.js';
import { COLORS } from '../../src/constants.js';

export { evalCondition };

const hexColor = (v) => (typeof v === 'number' ? `#${v.toString(16).padStart(6, '0')}` : v);

// Default color maps for editor rendering — synchronized with 2D card renderer.js
const DOOR_COLORS = {
  leaf: COLORS.DOOR_LEAF,
  leafStroke: COLORS.DOOR_STROKE,
  frame: COLORS.DOOR_FRAME,
  handle: COLORS.DOOR_HANDLE,
  threshold: COLORS.DOOR_THRESHOLD,
};

const WINDOW_COLORS = {
  sill: COLORS.WINDOW_SILL,
  glass: hexColor(COLORS.WINDOW_GLASS),
  glassStroke: COLORS.WINDOW_GLASS_STROKE,
  frame: COLORS.WINDOW_FRAME,
};

function resolveColor(token, colorMap) {
  if (!token || token === 'none') return undefined;
  return colorMap[token] ?? token;
}

/**
 * Renders door shapes into a Konva Group.
 * Architectural swing doors default to open (`isOpen: true`) to display the swing arc.
 *
 * @param {Konva.Group} group - Target group to add shapes to
 * @param {string} doorType - e.g. 'single', 'double', 'sliding'
 * @param {number} w - Door width (cm)
 * @param {number} h - Wall thickness (cm)
 * @param {Object} [opts]
 * @param {string} [opts.swing] - 'in' | 'out' (default: 'in')
 * @param {string} [opts.stroke] - Fallback stroke color
 * @param {number} [opts.strokeWidth] - Fallback stroke width
 */
export function renderDoorKonva(group, doorType, w, h, opts = {}) {
  const { swing = 'in', stroke, strokeWidth } = opts;
  const isArchitecturalSwing = doorType === 'single' || doorType === 'double' || doorType === 'swing-both' || !doorType;
  const state = { isOpen: opts.isOpen ?? isArchitecturalSwing, swingOut: swing === 'out' };
  const isHighlighted = Boolean(stroke && stroke !== '#654321' && stroke !== '#8B4513');
  const shapes = getDoorSymbol(doorType, w, h);
  const filtered = shapes.filter(s => evalCondition(s.condition, state));
  filtered.forEach(s => _addShape(group, s, DOOR_COLORS, stroke || '#654321', strokeWidth ?? 1, isHighlighted));
}

/**
 * Renders window shapes into a Konva Group.
 *
 * @param {Konva.Group} group - Target group to add shapes to
 * @param {string} windowType - e.g. 'standard', 'sliding', 'french'
 * @param {number} w - Window width (cm)
 * @param {number} h - Wall thickness (cm)
 * @param {Object} [opts]
 * @param {string} [opts.stroke] - Fallback stroke color
 * @param {number} [opts.strokeWidth] - Fallback stroke width
 */
export function renderWindowKonva(group, windowType, w, h, opts = {}) {
  const { stroke, strokeWidth } = opts;
  const isHighlighted = Boolean(stroke && stroke !== '#5f9ea0');
  const shapes = getWindowSymbol(windowType, w, h);
  // Windows have no conditions, render all shapes
  shapes.forEach(s => _addShape(group, s, WINDOW_COLORS, stroke || '#5f9ea0', strokeWidth ?? 1, isHighlighted));
}

/**
 * Converts a ShapePrimitive into a Konva node and adds it to the group.
 */
function _addShape(group, shape, colorMap, selStroke, selStrokeWidth, overrideStroke = false) {
  const fill = resolveColor(shape.fill, colorMap);
  const hasExplicitStroke = Boolean(shape.stroke && shape.stroke !== 'none');
  const stroke = shape.stroke === 'none'
    ? undefined
    : (overrideStroke
      ? selStroke
      : (hasExplicitStroke ? resolveColor(shape.stroke, colorMap) : undefined));
  const sw = stroke
    ? (overrideStroke ? Math.max(shape.strokeWidth ?? 1, selStrokeWidth) : (shape.strokeWidth ?? selStrokeWidth))
    : 0;
  const opacity = shape.opacity;

  switch (shape.type) {
    case 'rect':
      group.add(new Konva.Rect({
        x: shape.x, y: shape.y,
        width: shape.w, height: shape.h,
        fill, stroke, strokeWidth: sw,
        dash: shape.dash, opacity,
      }));
      break;

    case 'arc':
      // Same open path as the SVG card (Konva.Arc would draw a pie wedge with radii)
      group.add(new Konva.Path({
        data: arcPath(shape.cx, shape.cy, shape.r, shape.startAngle, shape.endAngle),
        fill, stroke, strokeWidth: sw,
        dash: shape.dash, opacity,
      }));
      break;

    case 'line':
      group.add(new Konva.Line({
        points: [shape.x1, shape.y1, shape.x2, shape.y2],
        stroke, strokeWidth: sw,
        dash: shape.dash, opacity,
      }));
      break;

    case 'polyline':
      group.add(new Konva.Line({
        points: shape.points,
        stroke, strokeWidth: sw,
        lineJoin: shape.lineJoin,
        lineCap: shape.lineCap,
        opacity,
      }));
      break;

    case 'circle':
      group.add(new Konva.Circle({
        x: shape.cx, y: shape.cy,
        radius: shape.r,
        fill, stroke, strokeWidth: stroke ? sw : 0, opacity,
      }));
      break;

    case 'polygon':
      group.add(new Konva.Line({
        points: shape.points,
        fill, closed: true,
        opacity,
      }));
      break;
  }
}
