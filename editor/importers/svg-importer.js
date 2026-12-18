/**
 * SVG floorplan importer.
 *
 * Converts SVG shapes to floorplan rooms, doors, and windows.
 * Uses the browser's native DOMParser — no external dependencies.
 *
 * Extraction rules:
 *   - <polygon> and <path> (closed, ≥3 points) → rooms
 *   - <rect> with id/class containing "door" → door
 *   - <rect> with id/class containing "window" / "win" → window
 *   - <g> groups with matching id/class → doors or windows
 *
 * Coordinate mapping:
 *   - SVG uses px with origin at top-left (y increases downward).
 *   - We flip Y so origin is bottom-left (y increases upward = our z axis).
 *   - Scale: read from viewBox. User can pass an explicit scaleFactor (px→cm).
 *
 * @module svg-importer
 */

/**
 * Parse SVG text into floorplan data.
 * @param {string} svgText - Raw SVG markup
 * @param {Object} [options]
 * @param {number} [options.scaleFactor=1] - px → cm conversion (e.g. 3.7795 for 96dpi)
 * @returns {{ rooms: Object[], doors: Object[], windows: Object[], errors: string[] }}
 */
export function importSVG(svgText, options = {}) {
  const errors = [];
  const scaleFactor = options.scaleFactor ?? 1;

  let doc;
  try {
    const parser = new DOMParser();
    doc = parser.parseFromString(svgText, 'image/svg+xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) throw new Error(parseError.textContent.slice(0, 200));
  } catch (e) {
    return { rooms: [], doors: [], windows: [], errors: [`SVG: Parse error: ${e.message}`] };
  }

  const svgEl = doc.querySelector('svg');
  if (!svgEl) {
    return { rooms: [], doors: [], windows: [], errors: ['SVG: No <svg> root element found'] };
  }

  // Determine canvas height for Y-flip (SVG origin top-left → our origin bottom-left)
  const viewBox = parseViewBox(svgEl.getAttribute('viewBox'));
  const canvasHeight = viewBox
    ? viewBox.height
    : parseFloat(svgEl.getAttribute('height') || '0');

  /** Convert SVG coordinates to floorplan cm. */
  function toFloorplan(svgX, svgY) {
    return [
      Math.round(svgX * scaleFactor),
      Math.round((canvasHeight - svgY) * scaleFactor)  // Y-flip
    ];
  }

  const rooms = [];
  const doors = [];
  const windows = [];
  let roomIdx = 0;

  // Process all relevant SVG elements
  const candidates = doc.querySelectorAll('polygon, polyline, rect, path, g[id], g[class]');

  for (const el of candidates) {
    const tag = el.tagName.toLowerCase();
    const id = el.getAttribute('id') || '';
    const cls = el.getAttribute('class') || '';
    const label = (id + ' ' + cls).toLowerCase();

    // ── Doors & Windows (rect-based heuristic) ──────────────────────────────
    if (tag === 'rect') {
      if (isDoorLabel(label)) {
        const door = rectToOpening(el, toFloorplan, 'door');
        if (door) { doors.push(door); continue; }
      }
      if (isWindowLabel(label)) {
        const win = rectToOpening(el, toFloorplan, 'window');
        if (win) { windows.push(win); continue; }
      }
    }

    // ── Groups with door/window semantics ───────────────────────────────────
    if (tag === 'g') {
      if (isDoorLabel(label)) {
        const bbox = groupBBox(el);
        if (bbox) {
          const [x, z] = toFloorplan(bbox.cx, bbox.cy);
          doors.push({ x, z, w: Math.round(bbox.w * scaleFactor), h: 210, rot: 0, swing: 'in', entities: [] });
          continue;
        }
      }
      if (isWindowLabel(label)) {
        const bbox = groupBBox(el);
        if (bbox) {
          const [x, z] = toFloorplan(bbox.cx, bbox.cy);
          windows.push({ x, z, w: Math.round(bbox.w * scaleFactor), h: 120, y: 90, rot: 0, entities: [] });
          continue;
        }
      }
      // Skip generic groups — their children will be processed individually
      continue;
    }

    // ── Rooms (polygon / path) ───────────────────────────────────────────────
    if (tag === 'polygon') {
      const points = parsePolygonPoints(el.getAttribute('points') || '', toFloorplan);
      if (points.length >= 3) {
        const roomId = sanitizeId(id) || `room_${++roomIdx}`;
        rooms.push({
          id: roomId,
          name: id || roomId,
          color: extractFill(el) || '#e2e8f0',
          points,
          open_walls: []
        });
      }
      continue;
    }

    if (tag === 'path') {
      // Skip if labeled as door/window
      if (isDoorLabel(label) || isWindowLabel(label)) continue;

      const points = parsePathPoints(el.getAttribute('d') || '', toFloorplan);
      if (points.length >= 3) {
        const roomId = sanitizeId(id) || `room_${++roomIdx}`;
        rooms.push({
          id: roomId,
          name: id || roomId,
          color: extractFill(el) || '#e2e8f0',
          points,
          open_walls: []
        });
      }
      continue;
    }
  }

  if (rooms.length === 0) {
    errors.push('SVG: No room polygons found — use <polygon> or closed <path> elements for rooms');
  }

  return { rooms, doors, windows, errors };
}

// ── Coordinate parsers ────────────────────────────────────────────────────────

function parseViewBox(attr) {
  if (!attr) return null;
  const parts = attr.trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some(isNaN)) return null;
  return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
}

function parsePolygonPoints(pointsAttr, toFloorplan) {
  const pairs = pointsAttr.trim().split(/[\s,]+/);
  const points = [];
  for (let i = 0; i + 1 < pairs.length; i += 2) {
    const x = parseFloat(pairs[i]);
    const y = parseFloat(pairs[i + 1]);
    if (!isNaN(x) && !isNaN(y)) points.push(toFloorplan(x, y));
  }
  return points;
}

/**
 * Minimal path parser: extracts absolute move/line vertices from M/L/Z commands.
 * Handles only simple polygons (M x,y L x,y ... Z).
 */
function parsePathPoints(d, toFloorplan) {
  const points = [];
  // Separate commands AND commas so "M 10,20 L 100,20 Z" tokenizes cleanly
  const tokens = d
    .trim()
    .replace(/([MLZHVCSTQAmlzhvcstqa])/g, ' $1 ')
    .replace(/,/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  let i = 0;

  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === 'M' || cmd === 'L') {
      while (i + 1 < tokens.length && isNumeric(tokens[i]) && isNumeric(tokens[i + 1])) {
        const x = parseFloat(tokens[i++]);
        const y = parseFloat(tokens[i++]);
        points.push(toFloorplan(x, y));
      }
    } else if (cmd === 'Z' || cmd === 'z') {
      break;
    } else {
      while (i < tokens.length && isNumeric(tokens[i])) i++;
    }
  }
  return points;
}

function isNumeric(s) {
  return /^-?[\d.]+$/.test(s);
}

function rectToOpening(el, toFloorplan, type) {
  const x = parseFloat(el.getAttribute('x') || '0');
  const y = parseFloat(el.getAttribute('y') || '0');
  const w = parseFloat(el.getAttribute('width') || '0');
  const h = parseFloat(el.getAttribute('height') || '0');
  if (w <= 0 || h <= 0) return null;

  const [fx, fz] = toFloorplan(x + w / 2, y + h / 2);
  const [x0, z0] = toFloorplan(x, y);
  const [x1, z1] = toFloorplan(x + w, y + h);
  const scaledW = Math.abs(x1 - x0);
  const scaledH = Math.abs(z1 - z0);
  const isVertical = scaledH > scaledW;
  const openingW = Math.round(isVertical ? scaledH : scaledW);
  const rot = isVertical ? 90 : 0;

  if (type === 'door') {
    return { x: fx, z: fz, w: openingW || 90, h: 210, rot, swing: 'in', entities: [] };
  }
  return { x: fx, z: fz, w: openingW || 150, h: 120, y: 90, rot, entities: [] };
}

function groupBBox(groupEl) {
  // Compute approximate bounding box of a <g> from its child rects/polygons
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const child of groupEl.children) {
    const tag = child.tagName.toLowerCase();
    if (tag === 'rect') {
      const x = parseFloat(child.getAttribute('x') || '0');
      const y = parseFloat(child.getAttribute('y') || '0');
      const w = parseFloat(child.getAttribute('width') || '0');
      const h = parseFloat(child.getAttribute('height') || '0');
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w); maxY = Math.max(maxY, y + h);
    }
  }
  if (!isFinite(minX)) return null;
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
}

// ── Style helpers ─────────────────────────────────────────────────────────────

function extractFill(el) {
  const fill = el.getAttribute('fill') || el.style?.fill;
  if (!fill || fill === 'none' || fill === 'transparent') return null;
  // Normalize rgb() to hex if needed
  if (fill.startsWith('#')) return fill;
  const m = fill.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (m) {
    return '#' + [m[1], m[2], m[3]].map(n => parseInt(n).toString(16).padStart(2, '0')).join('');
  }
  return null;
}

// ── Label classifiers ─────────────────────────────────────────────────────────

function isDoorLabel(label) {
  return /door|puerta|porte/.test(label);
}

function isWindowLabel(label) {
  return /window|ventana|fen[eê]tre/.test(label);
}

function sanitizeId(raw) {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}
