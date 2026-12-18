/**
 * Pure polygon helpers shared by the card (2D/3D/Pixel) and the editor.
 * Points are [x, z] pairs in centimetres.
 */

/** Ray-casting point-in-polygon test. Points exactly on an edge may return either value. */
export function pointInPolygon(x, z, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Shortest distance from (x, z) to any polygon edge. */
export function distanceToEdges(x, z, points) {
  let best = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[j];
    const [bx, bz] = points[i];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    const d = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
    if (d < best) best = d;
  }
  return best;
}

function bounds(points) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const [x, z] of points) {
    if (x < minX) minX = x;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (z > maxZ) maxZ = z;
  }
  return { minX, minZ, maxX, maxZ };
}

/** Interior grid samples with their distance to the nearest wall, in row-major order. */
function interiorSamples(points, divisions) {
  const { minX, minZ, maxX, maxZ } = bounds(points);
  const step = Math.max(maxX - minX, maxZ - minZ) / divisions;
  if (!(step > 0)) return [];
  const out = [];
  for (let z = minZ + step / 2; z < maxZ; z += step) {
    for (let x = minX + step / 2; x < maxX; x += step) {
      if (pointInPolygon(x, z, points)) out.push({ x, z, edge: distanceToEdges(x, z, points) });
    }
  }
  return out;
}

/**
 * Approximate pole of inaccessibility: the interior point farthest from every wall.
 * Deterministic grid search; always inside for any simple polygon with area.
 */
export function poleOfInaccessibility(points) {
  if (!points || points.length < 3) return null;
  let best = null;
  for (const s of interiorSamples(points, 48)) {
    if (!best || s.edge > best.edge) best = s;
  }
  return best ? { x: best.x, z: best.z } : null;
}

/** Vertex average if it lies inside the polygon, otherwise the pole of inaccessibility. */
export function interiorCenter(points) {
  if (!points?.length) return { x: 0, z: 0 };
  const n = points.length;
  const avg = {
    x: points.reduce((s, p) => s + p[0], 0) / n,
    z: points.reduce((s, p) => s + p[1], 0) / n,
  };
  if (n < 3 || pointInPolygon(avg.x, avg.z, points)) return avg;
  return poleOfInaccessibility(points) || avg;
}

/**
 * Spread `count` points inside a polygon without overlap (greedy max-min / farthest-point sampling).
 * The first point is `seed` (when inside) so a lone entity keeps the room centre; each next point
 * maximises its distance to the already placed points, capped by twice its wall clearance so
 * points don't get pushed onto walls. Same inputs → same output.
 *
 * @param {number[][]} points - Room polygon
 * @param {number} count
 * @param {{x:number,z:number}} [seed]
 * @param {Array<{x:number,z:number}>} [occupied] - existing points that new ones keep away from
 * @returns {{x:number,z:number}[]}
 */
export function distributePointsInPolygon(points, count, seed = null, occupied = []) {
  if (!points || points.length < 3 || count <= 0) return [];
  const candidates = interiorSamples(points, 32);
  const fallback = seed && pointInPolygon(seed.x, seed.z, points) ? seed : poleOfInaccessibility(points);
  if (!fallback) return [];

  const chosen = [];
  const minDist = candidates.map(() => Infinity);
  const mark = (p) => {
    for (let i = 0; i < candidates.length; i++) {
      const d = Math.hypot(candidates[i].x - p.x, candidates[i].z - p.z);
      if (d < minDist[i]) minDist[i] = d;
    }
  };
  // Already-placed points repel new ones; with none, the seed is the first slot.
  occupied.forEach(mark);
  if (occupied.length === 0) {
    chosen.push({ x: fallback.x, z: fallback.z });
    mark(fallback);
  }

  while (chosen.length < count && candidates.length > 0) {
    let bestIdx = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const score = Math.min(minDist[i], candidates[i].edge * 2);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const pick = candidates[bestIdx];
    chosen.push({ x: pick.x, z: pick.z });
    mark(pick);
  }
  // Rooms smaller than the sample grid: reuse a slot rather than return fewer points.
  while (chosen.length < count) chosen.push({ ...(chosen[0] ?? fallback) });
  return chosen;
}
