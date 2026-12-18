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
  switch (subtype) {
    case 'double':     return _doorDouble(w, h);
    case 'swing-both': return _doorSwingBoth(w, h);
    case 'folding':    return _doorFolding(w, h);
    case 'sliding':    return _doorSliding(w, h);
    case 'custom':     return _doorCustom(w, h);
    case 'single':
    default:           return _doorSingle(w, h);
  }
}

/**
 * Door-leaf convention shared by 2D, editor, Pixel and 3D:
 *   - hinge sits on a jamb at y = 0 (left jamb x = -w/2, right jamb x = +w/2)
 *   - swing 'in' opens towards -y, 'out' towards +y, fully open = 90°
 *   - the swing arc is centred on the hinge, from the closed tip to the open tip
 * Arc angles are degrees, clockwise from +x in screen space (y down).
 */
const LEAF_T = 5;

function _arcAngles(hingeLeft, side) {
  if (hingeLeft) return side < 0 ? [270, 360] : [0, 90];
  return side < 0 ? [180, 270] : [90, 180];
}

/**
 * Shapes for one leaf. `side`: -1 = in, +1 = out. `cond`: swing condition ('swingOut' / '!swingOut').
 * `ghostSide` adds a faint arc on the opposite side (swing-both doors).
 */
function _leaf(hingeX, hingeLeft, len, side, cond, sw, ghostSide = false) {
  const [a0, a1] = _arcAngles(hingeLeft, side);
  const arc = (style, c) => ({ type: 'arc', cx: hingeX, cy: 0, r: len, startAngle: a0, endAngle: a1, stroke: 'leaf', ...style, condition: c });
  const shapes = [
    // Open: leaf perpendicular to the wall on the swing side
    { type: 'rect', x: hingeLeft ? hingeX : hingeX - LEAF_T, y: side < 0 ? -len : 0, w: LEAF_T, h: len,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, condition: `isOpen && ${cond}` },
    arc({ strokeWidth: sw, dash: [10, 10], opacity: 0.7 }, `isOpen && ${cond}`),
    // Closed: leaf across the opening + faint swing indicator
    { type: 'rect', x: hingeLeft ? hingeX : hingeX - len, y: -2.5, w: len, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.9, condition: `!isOpen && ${cond}` },
    arc({ strokeWidth: 1.5, dash: [6, 8], opacity: 0.25 }, `!isOpen && ${cond}`),
  ];
  if (ghostSide) {
    const [g0, g1] = _arcAngles(hingeLeft, -side);
    shapes.push({ type: 'arc', cx: hingeX, cy: 0, r: len, startAngle: g0, endAngle: g1,
      stroke: 'leaf', strokeWidth: sw, dash: [6, 4], opacity: 0.4, condition: `isOpen && ${cond}` });
  }
  return shapes;
}

/** Single leaf door, hinged on the left jamb */
function _doorSingle(w, h) {
  return [
    ..._leaf(-w / 2, true, w, -1, '!swingOut', 2),
    ..._leaf(-w / 2, true, w, +1, 'swingOut', 2),
  ];
}

/** Double door — two mirrored half-leaves hinged on both jambs */
function _doorDouble(w, h) {
  const half = w / 2;
  return [
    ..._leaf(-w / 2, true, half, -1, '!swingOut', 2),
    ..._leaf(w / 2, false, half, -1, '!swingOut', 2),
    ..._leaf(-w / 2, true, half, +1, 'swingOut', 2),
    ..._leaf(w / 2, false, half, +1, 'swingOut', 2),
  ];
}

/** Swing-both — single leaf with primary arc + faint arc on the opposite side */
function _doorSwingBoth(w, h) {
  return [
    ..._leaf(-w / 2, true, w, -1, '!swingOut', 2, true),
    ..._leaf(-w / 2, true, w, +1, 'swingOut', 2, true),
  ];
}

/** Folding door — zigzag polyline with fold circles */
function _doorFolding(w, h) {
  const sw = 2;
  const foldDepth = 8;
  const folds = 4;
  const segW = w / folds;
  const shapes = [];

  // ── Closed ──
  const ptsClosed = [];
  for (let i = 0; i <= folds; i++) {
    ptsClosed.push(-w / 2 + i * segW, i % 2 === 0 ? 0 : foldDepth);
  }
  shapes.push(
    { type: 'polyline', points: ptsClosed,
      stroke: 'leaf', strokeWidth: sw + 1, lineJoin: 'round',
      condition: '!isOpen' }
  );
  for (let i = 1; i < folds; i++) {
    shapes.push(
      { type: 'circle', cx: -w / 2 + i * segW, cy: i % 2 === 0 ? 0 : foldDepth,
        r: 2, fill: 'frame', condition: '!isOpen' }
    );
  }

  // ── Open (compressed near left jamb) ──
  const compSeg = 5;
  const ptsOpen = [];
  for (let i = 0; i <= folds; i++) {
    ptsOpen.push(-w / 2 + i * compSeg, i % 2 === 0 ? 0 : foldDepth / 2);
  }
  shapes.push(
    { type: 'polyline', points: ptsOpen,
      stroke: 'leaf', strokeWidth: sw + 1, lineJoin: 'round',
      condition: 'isOpen' }
  );
  for (let i = 1; i < folds; i++) {
    shapes.push(
      { type: 'circle', cx: -w / 2 + i * compSeg, cy: i % 2 === 0 ? 0 : foldDepth / 2,
        r: 2, fill: 'frame', condition: 'isOpen' }
    );
  }

  return shapes;
}

/** Sliding door — track + sliding panel + direction arrow */
function _doorSliding(w, h) {
  const sw = 2;
  const panelW = w * 0.6;
  return [
    // Track
    { type: 'rect', x: -w / 2, y: -3, w: w, h: 6,
      fill: 'none', stroke: 'frame', strokeWidth: sw },

    // Panel — closed position (left-aligned)
    { type: 'rect', x: -w / 2, y: -2.5, w: panelW, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen' },
    // Panel — open position (right-aligned)
    { type: 'rect', x: w / 2 - panelW, y: -2.5, w: panelW, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: 'isOpen' },

    // Direction arrow (closed → points right, open → points left)
    { type: 'polygon',
      points: [
        -w / 2 + panelW / 2 + 4, -5,
        -w / 2 + panelW / 2 - 2, -8,
        -w / 2 + panelW / 2 - 2, -2
      ],
      fill: 'leaf', opacity: 0.6, condition: '!isOpen' },
    { type: 'polygon',
      points: [
        w / 2 - panelW / 2 - 4, -5,
        w / 2 - panelW / 2 + 2, -8,
        w / 2 - panelW / 2 + 2, -2
      ],
      fill: 'leaf', opacity: 0.6, condition: 'isOpen' },
  ];
}

/** Custom door — dashed rect with diagonal */
function _doorCustom(w, h) {
  const sw = 2;
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: sw, dash: [5, 3] },
    { type: 'line', x1: -w / 2, y1: -h / 2, x2: w / 2, y2: h / 2,
      stroke: 'frame', strokeWidth: sw, dash: [5, 3], opacity: 0.5 },
  ];
}
