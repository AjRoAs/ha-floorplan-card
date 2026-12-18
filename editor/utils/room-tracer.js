/**
 * Trace a room outline from a raster floor plan (photo or scan) around a seed pixel.
 *
 * Walls are the dark pixels. Door gaps would let a flood fill leak into the next room, so walls
 * are grown by increasing radii until the fill stays enclosed; the filled region is then grown
 * back by the same radius so the outline reaches the wall faces again. Pure: works on any
 * `{width, height, data}` RGBA buffer (ImageData).
 */

const MAX_FILL_RATIO = 0.35;
const RADII = [0, 2, 3, 5, 8, 12, 17, 24];

function luminance(data, i) {
  return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
}

/** Chessboard distance (in px) from every pixel to the nearest `true` pixel of `mask`. */
function distanceTo(mask, w, h) {
  const INF = w + h;
  const d = new Int32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : INF;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!d[i]) continue;
      let m = d[i];
      if (x > 0) m = Math.min(m, d[i - 1] + 1);
      if (y > 0) {
        m = Math.min(m, d[i - w] + 1);
        if (x > 0) m = Math.min(m, d[i - w - 1] + 1);
        if (x < w - 1) m = Math.min(m, d[i - w + 1] + 1);
      }
      d[i] = m;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!d[i]) continue;
      let m = d[i];
      if (x < w - 1) m = Math.min(m, d[i + 1] + 1);
      if (y < h - 1) {
        m = Math.min(m, d[i + w] + 1);
        if (x < w - 1) m = Math.min(m, d[i + w + 1] + 1);
        if (x > 0) m = Math.min(m, d[i + w - 1] + 1);
      }
      d[i] = m;
    }
  }
  return d;
}

/** 4-connected flood fill over pixels where `open(i)`; returns null if it touches the border or grows too big. */
function flood(open, w, h, seed, maxCount) {
  const filled = new Uint8Array(w * h);
  const stack = [seed];
  filled[seed] = 1;
  let count = 0;
  while (stack.length) {
    const i = stack.pop();
    if (++count > maxCount) return null;
    const x = i % w;
    const y = (i - x) / w;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return null;
    for (const n of [i - 1, i + 1, i - w, i + w]) {
      if (!filled[n] && open(n)) {
        filled[n] = 1;
        stack.push(n);
      }
    }
  }
  return filled;
}

/** Outer boundary of a pixel region as a closed loop of pixel-corner points (clockwise in image space). */
function outerLoop(region, w, h) {
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && region[y * w + x] === 1;
  const next = new Map();
  const key = (x, y) => y * (w + 1) + x;
  const addEdge = (x0, y0, x1, y1) => {
    const k = key(x0, y0);
    if (!next.has(k)) next.set(k, []);
    next.get(k).push([x1, y1]);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) addEdge(x, y, x + 1, y);
      if (!inside(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1);
      if (!inside(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1);
      if (!inside(x - 1, y)) addEdge(x, y + 1, x, y);
    }
  }
  let best = [];
  while (next.size) {
    const [startKey] = next.keys();
    let cur = [startKey % (w + 1), Math.floor(startKey / (w + 1))];
    const loop = [];
    let k = startKey;
    while (next.has(k)) {
      const list = next.get(k);
      const nxt = list.pop();
      if (!list.length) next.delete(k);
      loop.push(cur);
      cur = nxt;
      k = key(cur[0], cur[1]);
    }
    if (loop.length > best.length) best = loop;
  }
  return best;
}

function perpDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (!len) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  return Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / len;
}

function douglasPeucker(points, eps) {
  if (points.length < 3) return points;
  let maxD = 0;
  let idx = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpDist(points[i], points[0], points.at(-1));
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD <= eps) return [points[0], points.at(-1)];
  return [...douglasPeucker(points.slice(0, idx + 1), eps).slice(0, -1), ...douglasPeucker(points.slice(idx), eps)];
}

/** Simplify a closed loop: split at the two mutually farthest-ish points so DP has stable anchors. */
export function simplifyLoop(loop, eps) {
  if (loop.length < 4) return loop;
  let far = 0;
  let farD = -1;
  for (let i = 1; i < loop.length; i++) {
    const d = Math.hypot(loop[i][0] - loop[0][0], loop[i][1] - loop[0][1]);
    if (d > farD) { farD = d; far = i; }
  }
  const a = douglasPeucker(loop.slice(0, far + 1), eps);
  const b = douglasPeucker([...loop.slice(far), loop[0]], eps);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

/**
 * @param {{width:number,height:number,data:Uint8ClampedArray}} img
 * @param {{x:number,y:number}} seed - pixel inside the room
 * @param {{wallRatio?:number}} [opts] - pixel counts as wall below seedLuminance * wallRatio
 * @returns {Array<[number,number]>|null} polygon in image pixels, or null when no enclosed room is found
 */
export function traceRoom(img, seed, { wallRatio = 0.6 } = {}) {
  const { width: w, height: h, data } = img;
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  if (sx < 1 || sy < 1 || sx >= w - 1 || sy >= h - 1) return null;
  const seedLum = luminance(data, (sy * w + sx) * 4);
  const threshold = seedLum * wallRatio;
  const wall = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) wall[i] = luminance(data, i * 4) < threshold ? 1 : 0;
  if (wall[sy * w + sx]) return null;

  const wallDist = distanceTo(wall, w, h);
  const seedIdx = sy * w + sx;
  const maxCount = Math.floor(w * h * MAX_FILL_RATIO);
  for (const r of RADII) {
    if (wallDist[seedIdx] <= r) break;
    const filled = flood((i) => wallDist[i] > r, w, h, seedIdx, maxCount);
    if (!filled) continue;
    // Grow back to the wall faces, without crossing into wall pixels
    const grow = r ? distanceTo(filled, w, h) : null;
    const region = r ? Uint8Array.from(grow, (d, i) => (d <= r && !wall[i] ? 1 : 0)) : filled;
    const loop = outerLoop(region, w, h);
    if (loop.length < 4) return null;
    const poly = simplifyLoop(loop, Math.max(1.5, r * 0.75));
    return poly.length >= 3 ? poly : null;
  }
  return null;
}

/**
 * Snap edges within `tolDeg` of horizontal/vertical to exact axis alignment (floor plans are mostly orthogonal).
 * @param {Array<[number,number]>} poly
 */
export function orthogonalize(poly, tolDeg = 10) {
  const out = poly.map((p) => [...p]);
  const tol = Math.tan((tolDeg * Math.PI) / 180);
  for (let i = 0; i < out.length; i++) {
    const a = out[i];
    const b = out[(i + 1) % out.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    if (Math.abs(dy) <= Math.abs(dx) * tol) {
      const y = (a[1] + b[1]) / 2;
      a[1] = y;
      b[1] = y;
    } else if (Math.abs(dx) <= Math.abs(dy) * tol) {
      const x = (a[0] + b[0]) / 2;
      a[0] = x;
      b[0] = x;
    }
  }
  // Drop vertices left collinear by the snapping
  return out.filter((p, i) => {
    const prev = out[(i - 1 + out.length) % out.length];
    const next = out[(i + 1) % out.length];
    return Math.abs((p[0] - prev[0]) * (next[1] - prev[1]) - (p[1] - prev[1]) * (next[0] - prev[0])) > 1e-6;
  });
}
