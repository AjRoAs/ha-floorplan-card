/**
 * Returns window symbol shapes for the given type.
 * @param {string} subtype - Window type ('standard', 'sliding', etc.)
 * @param {number} w - Window width (cm)
 * @param {number} h - Wall thickness (cm)
 * @returns {import('./doors.js').ShapePrimitive[]}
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
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    { type: 'rect', x: -w / 2, y: -h / 2, w: 4, h: h, fill: 'frame' },
    { type: 'rect', x: w / 2 - 4, y: -h / 2, w: 4, h: h, fill: 'frame' },
    { type: 'rect', x: -w / 2 + 4, y: -2, w: w - 8, h: 4,
      fill: 'glass', stroke: 'glassStroke', strokeWidth: sw },
  ];
}

/** Sliding window — two overlapping panels with opposing arrows */
function _windowSliding(w, h) {
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    { type: 'rect', x: -w / 2, y: -h / 2, w: w / 2 + 2, h: h,
      fill: 'glass', opacity: 0.5 },
    { type: 'rect', x: -2, y: -h / 2, w: w / 2 + 2, h: h,
      fill: 'glass', opacity: 0.5 },
    { type: 'rect', x: -w / 2, y: -h / 2, w: 4, h: h, fill: 'frame' },
    { type: 'rect', x: w / 2 - 4, y: -h / 2, w: 4, h: h, fill: 'frame' },
    { type: 'line', x1: 0, y1: -h / 2, x2: 0, y2: h / 2,
      stroke: 'frame', strokeWidth: 1 },
    { type: 'polygon', points: [
      -w / 4 - 3, 0,
      -w / 4 + 2, -3,
      -w / 4 + 2, 3
    ], fill: 'frame', opacity: 0.6 },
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
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    { type: 'rect', x: -w / 2 + 3, y: -h / 2 + 3, w: w - 6, h: h - 6,
      fill: 'glass', opacity: 0.4 },
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: 3 },
  ];
}

/** Picture-double — two panels with central mullion */
function _windowPictureDouble(w, h) {
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    { type: 'rect', x: -w / 2 + 3, y: -h / 2 + 3, w: w - 6, h: h - 6,
      fill: 'glass', opacity: 0.4 },
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: 3 },
    { type: 'rect', x: -1.5, y: -h / 2, w: 3, h: h, fill: 'frame' },
  ];
}

/** Picture-triple — three panels with two mullions */
function _windowPictureTriple(w, h) {
  const m1 = -w / 2 + w / 3;
  const m2 = -w / 2 + (2 * w) / 3;
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    { type: 'rect', x: -w / 2 + 3, y: -h / 2 + 3, w: w - 6, h: h - 6,
      fill: 'glass', opacity: 0.4 },
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: 3 },
    { type: 'rect', x: m1 - 1.5, y: -h / 2, w: 3, h: h, fill: 'frame' },
    { type: 'rect', x: m2 - 1.5, y: -h / 2, w: 3, h: h, fill: 'frame' },
  ];
}

/** French window — door-window hybrid with swing arcs and center mullion */
function _windowFrench(w, h) {
  const sw = 2;
  const arcR = w / 4;
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    { type: 'rect', x: -w / 2, y: -h / 2, w: 4, h: h, fill: 'frame' },
    { type: 'rect', x: w / 2 - 4, y: -h / 2, w: 4, h: h, fill: 'frame' },
    { type: 'rect', x: -w / 2 + 4, y: -2, w: w - 8, h: 4,
      fill: 'glass', stroke: 'glassStroke', strokeWidth: sw },
    { type: 'line', x1: 0, y1: -h / 2, x2: 0, y2: h / 2,
      stroke: 'frame', strokeWidth: 2 },
    { type: 'arc', cx: -w / 2 + 4, cy: h / 2, r: arcR,
      startAngle: 270, endAngle: 360,
      stroke: 'frame', strokeWidth: 1, dash: [4, 3], opacity: 0.5 },
    { type: 'arc', cx: w / 2 - 4, cy: h / 2, r: arcR,
      startAngle: 180, endAngle: 270,
      stroke: 'frame', strokeWidth: 1, dash: [4, 3], opacity: 0.5 },
  ];
}

/** Full-wall window — minimalist, thin frame, full glass (NO sill) */
function _windowFullWall(w, h) {
  const tick = 6;
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'glass', opacity: 0.35 },
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h,
      fill: 'none', stroke: 'frame', strokeWidth: 2 },
    { type: 'line', x1: -w / 2, y1: -tick / 2, x2: -w / 2, y2: tick / 2,
      stroke: 'frame', strokeWidth: 3 },
    { type: 'line', x1: w / 2, y1: -tick / 2, x2: w / 2, y2: tick / 2,
      stroke: 'frame', strokeWidth: 3 },
  ];
}

/** Casement window — standard frame + glass with opening arc on one side */
function _windowCasement(w, h) {
  const sw = 2;
  const arcR = w / 3;
  return [
    { type: 'rect', x: -w / 2, y: -h / 2, w: w, h: h, fill: 'sill' },
    { type: 'rect', x: -w / 2, y: -h / 2, w: 4, h: h, fill: 'frame' },
    { type: 'rect', x: w / 2 - 4, y: -h / 2, w: 4, h: h, fill: 'frame' },
    { type: 'rect', x: -w / 2 + 4, y: -2, w: w - 8, h: 4,
      fill: 'glass', stroke: 'glassStroke', strokeWidth: sw },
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
