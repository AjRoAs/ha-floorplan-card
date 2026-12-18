/**
 * @typedef {Object} ShapePrimitive
 * @property {string} type - 'rect' | 'arc' | 'line' | 'polyline' | 'circle' | 'polygon'
 * @property {string} [condition] - conditional rendering expression
 * @property {string|number} [fill] - color token or value
 * @property {string|number} [stroke] - color token or value
 * @property {number} [strokeWidth] - stroke width
 * @property {number[]} [dash] - dash array
 * @property {number} [opacity] - opacity
 * @property {string} [lineJoin] - line join style
 * @property {string} [lineCap] - line cap style
 * @property {number} [x] - x coordinate
 * @property {number} [y] - y coordinate
 * @property {number} [w] - width (for rect)
 * @property {number} [h] - height (for rect)
 * @property {number} [cx] - center x (for arc/circle)
 * @property {number} [cy] - center y (for arc/circle)
 * @property {number} [r] - radius (for arc/circle)
 * @property {number} [startAngle] - start angle in degrees (for arc)
 * @property {number} [endAngle] - end angle in degrees (for arc)
 * @property {number} [x1] - start x (for line)
 * @property {number} [y1] - start y (for line)
 * @property {number} [x2] - end x (for line)
 * @property {number} [y2] - end y (for line)
 * @property {number[]} [points] - points array (for polyline/polygon)
 */

/**
 * Returns door symbol shapes for the given type.
 * Coordinates are absolute (in cm), centered on the door opening.
 *
 * Coordinate system: origin at center of opening.
 *   x: along wall (-w/2 to w/2)
 *   y: perpendicular to wall (negative = "in", positive = "out")
 *
 * @param {string} subtype - Door type ('single', 'double', etc.)
 * @param {number} w - Door width (cm)
 * @param {number} h - Wall thickness (cm, typically ~15)
 * @returns {ShapePrimitive[]}
 */
export function getDoorSymbol(subtype, w, h) {
  let shapes;
  switch (subtype) {
    case 'double':     shapes = _doorDouble(w, h); break;
    case 'swing-both': shapes = _doorSwingBoth(w, h); break;
    case 'folding':    shapes = _doorFolding(w, h); break;
    case 'sliding':    shapes = _doorSliding(w, h); break;
    case 'custom':     shapes = _doorCustom(w, h); break;
    case 'single':
    default:           shapes = _doorSingle(w, h);
  }
  return [..._opening(w, h), ...shapes, ..._jambs(w, h)];
}

/**
 * Door-leaf convention shared by 2D, editor, Pixel and 3D:
 *   - hinge sits on a jamb at y = 0 (left jamb x = -w/2, right jamb x = +w/2)
 *   - swing 'in' opens towards -y, 'out' towards +y, fully open = 90°
 *   - the swing arc is centred on the hinge, from the closed tip to the open tip
 * Arc angles are degrees, clockwise from +x in screen space (y down).
 */
const LEAF_T = 4;
const JAMB_W = 5;
const SWEEP_SEGMENTS = 12;

/** Light threshold across the wall gap: reads as "the wall is open here". */
function _opening(w, h) {
  return [{ type: 'rect', x: -w / 2, y: -h / 2, w, h, fill: 'threshold', stroke: 'none' }];
}

/** Solid jamb posts at both ends of the opening, drawn last so they cap the leaf hinge. */
function _jambs(w, h) {
  return [
    { type: 'rect', x: -w / 2 - 1, y: -h / 2, w: JAMB_W, h, fill: 'frame', stroke: 'none' },
    { type: 'rect', x: w / 2 - JAMB_W + 1, y: -h / 2, w: JAMB_W, h, fill: 'frame', stroke: 'none' },
  ];
}

function _arcAngles(hingeLeft, side) {
  if (hingeLeft) return side < 0 ? [270, 360] : [0, 90];
  return side < 0 ? [180, 270] : [90, 180];
}

/** Pie-slice polygon of the area the leaf sweeps (hinge + arc samples). */
function _sweep(hingeX, len, a0, a1) {
  const pts = [hingeX, 0];
  for (let i = 0; i <= SWEEP_SEGMENTS; i++) {
    const a = ((a0 + ((a1 - a0) * i) / SWEEP_SEGMENTS) * Math.PI) / 180;
    pts.push(Math.round((hingeX + len * Math.cos(a)) * 100) / 100, Math.round(len * Math.sin(a) * 100) / 100);
  }
  return pts;
}

/**
 * Shapes for one leaf. `side`: -1 = in, +1 = out. `cond`: swing condition ('swingOut' / '!swingOut').
 * `ghostSide` adds a faint arc on the opposite side (swing-both doors).
 */
function _leaf(hingeX, hingeLeft, len, side, cond, ghostSide = false) {
  const [a0, a1] = _arcAngles(hingeLeft, side);
  const dir = hingeLeft ? 1 : -1;
  const open = `isOpen && ${cond}`;
  const closed = `!isOpen && ${cond}`;
  const shapes = [
    // Open: swept area, swing arc, leaf perpendicular to the wall, handle near the free end
    { type: 'polygon', points: _sweep(hingeX, len, a0, a1), fill: 'leaf', stroke: 'none', opacity: 0.12, condition: open },
    { type: 'arc', cx: hingeX, cy: 0, r: len, startAngle: a0, endAngle: a1, stroke: 'leafStroke', strokeWidth: 1.2, opacity: 0.75, condition: open },
    { type: 'rect', role: 'leaf', x: hingeLeft ? hingeX : hingeX - LEAF_T, y: side < 0 ? -len : 0, w: LEAF_T, h: len,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: 1, condition: open },
    { type: 'circle', cx: hingeX + dir * (LEAF_T + 2.5), cy: side * len * 0.86, r: 2, fill: 'handle', stroke: 'leafStroke', strokeWidth: 0.6, condition: open },
    // Closed: leaf across the opening + faint dotted swing indicator
    { type: 'arc', cx: hingeX, cy: 0, r: len, startAngle: a0, endAngle: a1, stroke: 'leafStroke', strokeWidth: 1, dash: [2, 5], opacity: 0.35, condition: closed },
    { type: 'rect', role: 'leaf', x: hingeLeft ? hingeX : hingeX - len, y: -LEAF_T / 2, w: len, h: LEAF_T,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: 1, condition: closed },
    { type: 'circle', cx: hingeX + dir * len * 0.86, cy: side * (LEAF_T / 2 + 2.5), r: 2, fill: 'handle', stroke: 'leafStroke', strokeWidth: 0.6, condition: closed },
  ];
  if (ghostSide) {
    const [g0, g1] = _arcAngles(hingeLeft, -side);
    shapes.unshift({ type: 'arc', cx: hingeX, cy: 0, r: len, startAngle: g0, endAngle: g1,
      stroke: 'leafStroke', strokeWidth: 1, dash: [6, 4], opacity: 0.4, condition: open });
  }
  return shapes;
}

/** Single leaf door, hinged on the left jamb */
function _doorSingle(w) {
  return [
    ..._leaf(-w / 2, true, w, -1, '!swingOut'),
    ..._leaf(-w / 2, true, w, +1, 'swingOut'),
  ];
}

/** Double door — two mirrored half-leaves hinged on both jambs */
function _doorDouble(w) {
  const half = w / 2;
  return [
    ..._leaf(-w / 2, true, half, -1, '!swingOut'),
    ..._leaf(w / 2, false, half, -1, '!swingOut'),
    ..._leaf(-w / 2, true, half, +1, 'swingOut'),
    ..._leaf(w / 2, false, half, +1, 'swingOut'),
  ];
}

/** Swing-both — single leaf with primary arc + faint arc on the opposite side */
function _doorSwingBoth(w) {
  return [
    ..._leaf(-w / 2, true, w, -1, '!swingOut', true),
    ..._leaf(-w / 2, true, w, +1, 'swingOut', true),
  ];
}

/** Folding door — zigzag panels with hinge dots; folded against the left jamb when open */
function _doorFolding(w) {
  const folds = 4;
  const build = (segW, depth, cond) => {
    const pts = [];
    for (let i = 0; i <= folds; i++) pts.push(-w / 2 + i * segW, i % 2 === 0 ? 0 : depth);
    const shapes = [{ type: 'polyline', points: pts, stroke: 'leaf', strokeWidth: LEAF_T, lineJoin: 'round', lineCap: 'round', condition: cond }];
    for (let i = 1; i < folds; i++) {
      shapes.push({ type: 'circle', cx: pts[i * 2], cy: pts[i * 2 + 1], r: 1.8, fill: 'leafStroke', condition: cond });
    }
    return shapes;
  };
  return [...build(w / folds, 10, '!isOpen'), ...build(5, 14, 'isOpen')];
}

/** Sliding door — double track, fixed + sliding panel and travel arrow */
function _doorSliding(w) {
  const panelW = w * 0.55;
  const arrowY = -9;
  const arrow = (x, dir, cond) => ({
    type: 'polygon', points: [x + dir * 5, arrowY, x - dir * 2, arrowY - 3.5, x - dir * 2, arrowY + 3.5],
    fill: 'leafStroke', opacity: 0.7, condition: cond,
  });
  return [
    { type: 'line', x1: -w / 2, y1: -2.5, x2: w / 2, y2: -2.5, stroke: 'frame', strokeWidth: 1, opacity: 0.6 },
    { type: 'line', x1: -w / 2, y1: 2.5, x2: w / 2, y2: 2.5, stroke: 'frame', strokeWidth: 1, opacity: 0.6 },
    // Panel — closed (covers the gap from the left jamb) / open (parked right)
    { type: 'rect', role: 'leaf', x: -w / 2, y: -2.5 - LEAF_T / 2, w: panelW, h: LEAF_T, fill: 'leaf', stroke: 'leafStroke', strokeWidth: 1, condition: '!isOpen' },
    { type: 'rect', role: 'leaf', x: w / 2 - panelW, y: -2.5 - LEAF_T / 2, w: panelW, h: LEAF_T, fill: 'leaf', stroke: 'leafStroke', strokeWidth: 1, condition: 'isOpen' },
    // Fixed panel on the other track
    { type: 'rect', x: w / 2 - panelW, y: 2.5 - LEAF_T / 2, w: panelW, h: LEAF_T, fill: 'leaf', opacity: 0.55, stroke: 'leafStroke', strokeWidth: 0.8, condition: '!isOpen' },
    { type: 'rect', x: w / 2 - panelW, y: 2.5 - LEAF_T / 2, w: panelW, h: LEAF_T, fill: 'leaf', opacity: 0.55, stroke: 'leafStroke', strokeWidth: 0.8, condition: 'isOpen' },
    { type: 'line', x1: -w * 0.2, y1: arrowY, x2: w * 0.2, y2: arrowY, stroke: 'leafStroke', strokeWidth: 1, opacity: 0.7 },
    arrow(w * 0.2, 1, '!isOpen'),
    arrow(-w * 0.2, -1, 'isOpen'),
  ];
}

/** Custom door — dashed outline with diagonal */
function _doorCustom(w, h) {
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w, h, fill: 'none', stroke: 'frame', strokeWidth: 1.5, dash: [5, 3] },
    { type: 'line', x1: -w / 2, y1: -h / 2, x2: w / 2, y2: h / 2, stroke: 'frame', strokeWidth: 1.5, dash: [5, 3], opacity: 0.5 },
  ];
}
