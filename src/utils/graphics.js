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

// ─── Door Symbols ────────────────────────────────────────────────────────────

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

/** Single leaf door */
function _doorSingle(w, h) {
  const sw = 2; // LINE_WIDTH_2D / 6 = 12/6 = 2
  return [
    // ── Closed / swingIn ──
    { type: 'rect', x: -w / 2, y: -w, w: 5, h: w,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen && !swingOut' },
    { type: 'arc', cx: -w / 2 + 5, cy: -w, r: w,
      startAngle: 0, endAngle: 90,
      stroke: 'leaf', strokeWidth: sw, dash: [10, 10], opacity: 0.7,
      condition: '!isOpen && !swingOut' },

    // ── Closed / swingOut ──
    { type: 'rect', x: -w / 2, y: 0, w: 5, h: w,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen && swingOut' },
    { type: 'arc', cx: -w / 2 + 5, cy: 0, r: w,
      startAngle: 270, endAngle: 360,
      stroke: 'leaf', strokeWidth: sw, dash: [10, 10], opacity: 0.7,
      condition: '!isOpen && swingOut' },

    // ── Open / swingIn ──
    { type: 'rect', x: -w / 2, y: -h / 2 - 2.5, w: w, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.8,
      condition: 'isOpen && !swingOut' },

    // ── Open / swingOut ──
    { type: 'rect', x: -w / 2, y: h / 2 - 2.5, w: w, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.8,
      condition: 'isOpen && swingOut' },
  ];
}

/** Double door — two mirrored half-leaves with arcs */
function _doorDouble(w, h) {
  const sw = 2;
  const halfW = w / 2;
  return [
    // ── Closed / swingIn ──
    // Left half-leaf
    { type: 'rect', x: -w / 2, y: -halfW, w: 5, h: halfW,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen && !swingOut' },
    { type: 'arc', cx: -w / 2 + 5, cy: -halfW, r: halfW,
      startAngle: 0, endAngle: 90,
      stroke: 'leaf', strokeWidth: sw, dash: [10, 10], opacity: 0.7,
      condition: '!isOpen && !swingOut' },
    // Right half-leaf
    { type: 'rect', x: w / 2 - 5, y: -halfW, w: 5, h: halfW,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen && !swingOut' },
    { type: 'arc', cx: w / 2 - 5, cy: -halfW, r: halfW,
      startAngle: 90, endAngle: 180,
      stroke: 'leaf', strokeWidth: sw, dash: [10, 10], opacity: 0.7,
      condition: '!isOpen && !swingOut' },

    // ── Closed / swingOut ──
    { type: 'rect', x: -w / 2, y: 0, w: 5, h: halfW,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen && swingOut' },
    { type: 'arc', cx: -w / 2 + 5, cy: 0, r: halfW,
      startAngle: 270, endAngle: 360,
      stroke: 'leaf', strokeWidth: sw, dash: [10, 10], opacity: 0.7,
      condition: '!isOpen && swingOut' },
    { type: 'rect', x: w / 2 - 5, y: 0, w: 5, h: halfW,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen && swingOut' },
    { type: 'arc', cx: w / 2 - 5, cy: 0, r: halfW,
      startAngle: 180, endAngle: 270,
      stroke: 'leaf', strokeWidth: sw, dash: [10, 10], opacity: 0.7,
      condition: '!isOpen && swingOut' },

    // ── Open / swingIn ──
    { type: 'rect', x: -w / 2, y: -h / 2 - 2.5, w: halfW, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.8,
      condition: 'isOpen && !swingOut' },
    { type: 'rect', x: 0, y: -h / 2 - 2.5, w: halfW, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.8,
      condition: 'isOpen && !swingOut' },

    // ── Open / swingOut ──
    { type: 'rect', x: -w / 2, y: h / 2 - 2.5, w: halfW, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.8,
      condition: 'isOpen && swingOut' },
    { type: 'rect', x: 0, y: h / 2 - 2.5, w: halfW, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.8,
      condition: 'isOpen && swingOut' },
  ];
}

/** Swing-both — single leaf with primary + secondary arcs */
function _doorSwingBoth(w, h) {
  const sw = 2;
  return [
    // ── Closed / swingIn ──
    { type: 'rect', x: -w / 2, y: -w, w: 5, h: w,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen && !swingOut' },
    // Primary arc (in)
    { type: 'arc', cx: -w / 2 + 5, cy: -w, r: w,
      startAngle: 0, endAngle: 90,
      stroke: 'leaf', strokeWidth: sw, dash: [10, 10], opacity: 0.7,
      condition: '!isOpen && !swingOut' },
    // Secondary arc (out, faint)
    { type: 'arc', cx: -w / 2 + 5, cy: w, r: w,
      startAngle: 270, endAngle: 360,
      stroke: 'leaf', strokeWidth: sw, dash: [6, 4], opacity: 0.4,
      condition: '!isOpen && !swingOut' },

    // ── Closed / swingOut ──
    { type: 'rect', x: -w / 2, y: 0, w: 5, h: w,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw,
      condition: '!isOpen && swingOut' },
    // Primary arc (out)
    { type: 'arc', cx: -w / 2 + 5, cy: 0, r: w,
      startAngle: 270, endAngle: 360,
      stroke: 'leaf', strokeWidth: sw, dash: [10, 10], opacity: 0.7,
      condition: '!isOpen && swingOut' },
    // Secondary arc (in, faint)
    { type: 'arc', cx: -w / 2 + 5, cy: -w, r: w,
      startAngle: 0, endAngle: 90,
      stroke: 'leaf', strokeWidth: sw, dash: [6, 4], opacity: 0.4,
      condition: '!isOpen && swingOut' },

    // ── Open / swingIn ──
    { type: 'rect', x: -w / 2, y: -h / 2 - 2.5, w: w, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.8,
      condition: 'isOpen && !swingOut' },

    // ── Open / swingOut ──
    { type: 'rect', x: -w / 2, y: h / 2 - 2.5, w: w, h: 5,
      fill: 'leaf', stroke: 'leafStroke', strokeWidth: sw, opacity: 0.8,
      condition: 'isOpen && swingOut' },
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
  // Fold circles at intermediate vertices only (skip first and last)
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
  // Fold circles for open state (intermediate only)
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


// ─── Window Symbols ──────────────────────────────────────────────────────────

/**
 * Returns window symbol shapes for the given type.
 * @param {string} subtype - Window type ('standard', 'sliding', etc.)
 * @param {number} w - Window width (cm)
 * @param {number} h - Wall thickness (cm)
 * @returns {ShapePrimitive[]}
 */
export function getWindowSymbol(subtype, w, h) {
  switch (subtype) {
    case 'sliding':        return _windowSliding(w, h);
    case 'picture':        return _windowPicture(w, h);
    case 'picture-double': return _windowPictureDouble(w, h);
    case 'picture-triple': return _windowPictureTriple(w, h);
    case 'french':         return _windowFrench(w, h);
    case 'full-wall':      return _windowFullWall(w, h);
    case 'casement':       return _windowCasement(w, h);
    case 'custom':         return _windowCustom(w, h);
    case 'standard':
    default:               return _windowStandard(w, h);
  }
}

/** Standard window — sill + left/right frame (4px) + center glass line */
function _windowStandard(w, h) {
  const sw = 2;
  return [
    // Sill background
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    // Left frame
    { type: 'rect', x: -w / 2, y: -h / 2, w: 4, h: h, fill: 'frame' },
    // Right frame
    { type: 'rect', x: w / 2 - 4, y: -h / 2, w: 4, h: h, fill: 'frame' },
    // Glass center line
    { type: 'rect', x: -w / 2 + 4, y: -2, w: w - 8, h: 4,
      fill: 'glass', stroke: 'glassStroke', strokeWidth: sw },
  ];
}

/** Sliding window — two overlapping panels with opposing arrows */
function _windowSliding(w, h) {
  return [
    // Sill background
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    // Left panel
    { type: 'rect', x: -w / 2, y: -h / 2, w: w / 2 + 2, h: h,
      fill: 'glass', opacity: 0.5 },
    // Right panel
    { type: 'rect', x: -2, y: -h / 2, w: w / 2 + 2, h: h,
      fill: 'glass', opacity: 0.5 },
    // Left frame
    { type: 'rect', x: -w / 2, y: -h / 2, w: 4, h: h, fill: 'frame' },
    // Right frame
    { type: 'rect', x: w / 2 - 4, y: -h / 2, w: 4, h: h, fill: 'frame' },
    // Center divider
    { type: 'line', x1: 0, y1: -h / 2, x2: 0, y2: h / 2,
      stroke: 'frame', strokeWidth: 1 },
    // Left arrow (pointing left)
    { type: 'polygon', points: [
      -w / 4 - 3, 0,
      -w / 4 + 2, -3,
      -w / 4 + 2, 3
    ], fill: 'frame', opacity: 0.6 },
    // Right arrow (pointing right)
    { type: 'polygon', points: [
      w / 4 + 3, 0,
      w / 4 - 2, -3,
      w / 4 - 2, 3
    ], fill: 'frame', opacity: 0.6 },
  ];
}

/** Picture window — single thick-framed pane, clean glass */
function _windowPicture(w, h) {
  return [
    // Sill background
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    // Glass fill (inset 3px)
    { type: 'rect', x: -w / 2 + 3, y: -h / 2 + 3, w: w - 6, h: h - 6,
      fill: 'glass', opacity: 0.4 },
    // Outer frame
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: 3 },
  ];
}

/** Picture-double — two panels with central mullion */
function _windowPictureDouble(w, h) {
  return [
    // Sill background
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    // Glass fill
    { type: 'rect', x: -w / 2 + 3, y: -h / 2 + 3, w: w - 6, h: h - 6,
      fill: 'glass', opacity: 0.4 },
    // Outer frame
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: 3 },
    // Center mullion
    { type: 'rect', x: -1.5, y: -h / 2, w: 3, h: h, fill: 'frame' },
  ];
}

/** Picture-triple — three panels with two mullions */
function _windowPictureTriple(w, h) {
  const m1 = -w / 2 + w / 3;
  const m2 = -w / 2 + (2 * w) / 3;
  return [
    // Sill background
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    // Glass fill
    { type: 'rect', x: -w / 2 + 3, y: -h / 2 + 3, w: w - 6, h: h - 6,
      fill: 'glass', opacity: 0.4 },
    // Outer frame
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: 3 },
    // Mullion 1
    { type: 'rect', x: m1 - 1.5, y: -h / 2, w: 3, h: h, fill: 'frame' },
    // Mullion 2
    { type: 'rect', x: m2 - 1.5, y: -h / 2, w: 3, h: h, fill: 'frame' },
  ];
}

/** French window — door-window hybrid with swing arcs and center mullion */
function _windowFrench(w, h) {
  const sw = 2;
  const arcR = w / 4;
  return [
    // Sill background
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    // Left frame
    { type: 'rect', x: -w / 2, y: -h / 2, w: 4, h: h, fill: 'frame' },
    // Right frame
    { type: 'rect', x: w / 2 - 4, y: -h / 2, w: 4, h: h, fill: 'frame' },
    // Glass center line
    { type: 'rect', x: -w / 2 + 4, y: -2, w: w - 8, h: 4,
      fill: 'glass', stroke: 'glassStroke', strokeWidth: sw },
    // Center mullion
    { type: 'line', x1: 0, y1: -h / 2, x2: 0, y2: h / 2,
      stroke: 'frame', strokeWidth: 2 },
    // Left swing arc (from bottom-left frame edge outward)
    { type: 'arc', cx: -w / 2 + 4, cy: h / 2, r: arcR,
      startAngle: 270, endAngle: 360,
      stroke: 'frame', strokeWidth: 1, dash: [4, 3], opacity: 0.5 },
    // Right swing arc (from bottom-right frame edge outward)
    { type: 'arc', cx: w / 2 - 4, cy: h / 2, r: arcR,
      startAngle: 180, endAngle: 270,
      stroke: 'frame', strokeWidth: 1, dash: [4, 3], opacity: 0.5 },
  ];
}

/** Full-wall window — minimalist, thin frame, full glass (NO sill) */
function _windowFullWall(w, h) {
  const tick = 6;
  return [
    // Full glass fill (no sill background)
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'glass', opacity: 0.35 },
    // Thin frame
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: 2 },
    // Left tick
    { type: 'line', x1: -w / 2, y1: -tick / 2, x2: -w / 2, y2: tick / 2,
      stroke: 'frame', strokeWidth: 3 },
    // Right tick
    { type: 'line', x1: w / 2, y1: -tick / 2, x2: w / 2, y2: tick / 2,
      stroke: 'frame', strokeWidth: 3 },
  ];
}

/** Casement window — standard frame + glass with opening arc on one side */
function _windowCasement(w, h) {
  const sw = 2;
  const arcR = w / 3;
  return [
    // Sill background
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    // Left frame
    { type: 'rect', x: -w / 2, y: -h / 2, w: 4, h: h, fill: 'frame' },
    // Right frame
    { type: 'rect', x: w / 2 - 4, y: -h / 2, w: 4, h: h, fill: 'frame' },
    // Glass center line
    { type: 'rect', x: -w / 2 + 4, y: -2, w: w - 8, h: 4,
      fill: 'glass', stroke: 'glassStroke', strokeWidth: sw },
    // Opening arc (~30° from right edge outward)
    { type: 'arc', cx: w / 2 - 4, cy: -h / 2, r: arcR,
      startAngle: 0, endAngle: 30,
      stroke: 'frame', strokeWidth: 1, dash: [4, 3], opacity: 0.5 },
  ];
}

/** Custom window — dashed rect with diagonal line */
function _windowCustom(w, h) {
  const sw = 2;
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: sw, dash: [5, 3] },
    { type: 'line', x1: -w / 2, y1: -h / 2, x2: w / 2, y2: h / 2,
      stroke: 'frame', strokeWidth: sw, dash: [5, 3], opacity: 0.5 },
  ];
}
