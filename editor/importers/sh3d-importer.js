/**
 * Sweet Home 3D (.sh3d) importer.
 *
 * .sh3d files are ZIP archives containing a Home.xml file that describes
 * the floor plan. This importer extracts rooms (walls as polygons) and
 * openings (doors/windows) from the XML and converts them to the internal
 * floorplan format (units: cm, origin: bottom-left).
 *
 * Output format: floorplan-only config (no entities, no type/title keys).
 * Compatible with yamlToConfig() and configToFloorplanYaml().
 */

import JSZip from 'jszip';

/**
 * Parse ArrayBuffer or Uint8Array of a .sh3d file.
 * @param {ArrayBuffer|Uint8Array} buffer
 * @returns {Promise<{ rooms: Object[], doors: Object[], windows: Object[], errors: string[] }>}
 */
export async function importSH3D(buffer) {
  const errors = [];

  let zip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch (e) {
    return { rooms: [], doors: [], windows: [], errors: [`SH3D: Failed to read ZIP: ${e.message}`] };
  }

  const homeFile = zip.file('Home.xml') || zip.file('home.xml');
  if (!homeFile) {
    return { rooms: [], doors: [], windows: [], errors: ['SH3D: Home.xml not found in archive'] };
  }

  let xmlText;
  try {
    xmlText = await homeFile.async('text');
  } catch (e) {
    return { rooms: [], doors: [], windows: [], errors: [`SH3D: Failed to read Home.xml: ${e.message}`] };
  }

  return parseSH3DXml(xmlText, errors);
}

/**
 * Parse Home.xml text content.
 * Exposed for unit testing (synchronous path).
 * @param {string} xmlText
 * @param {string[]} [errors]
 * @returns {{ rooms: Object[], doors: Object[], windows: Object[], errors: string[] }}
 */
export function parseSH3DXml(xmlText, errors = []) {
  let doc;
  try {
    const parser = new DOMParser();
    doc = parser.parseFromString(xmlText, 'application/xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) throw new Error(parseError.textContent);
  } catch (e) {
    return { rooms: [], doors: [], windows: [], errors: [`SH3D: XML parse error: ${e.message}`] };
  }

  // SH3D uses centimetres internally — same as our system. No conversion needed.
  const rooms = parseRooms(doc, errors);
  const { doors, windows } = parseOpenings(doc, errors);

  return { rooms, doors, windows, errors };
}

// ── Internal helpers ──────────────────────────────────────────────────────────

/**
 * Extract rooms from <room> elements.
 * Each room has <point x="..." y="..."/> children (SH3D uses x/y; y maps to our z).
 */
function parseRooms(doc, errors) {
  const rooms = [];
  const roomEls = doc.querySelectorAll('home > room, room');

  roomEls.forEach((el, i) => {
    const id = el.getAttribute('id') || `room_${i + 1}`;
    const name = el.getAttribute('name') || id;
    const color = normalizeColor(el.getAttribute('floorColor')) || '#e2e8f0';

    const pointEls = el.querySelectorAll('point');
    if (pointEls.length < 3) {
      errors.push(`SH3D: Room "${id}" has fewer than 3 points — skipped`);
      return;
    }

    const points = Array.from(pointEls).map(p => [
      parseFloat(p.getAttribute('x') || '0'),
      parseFloat(p.getAttribute('y') || '0')  // SH3D y → our z
    ]);

    rooms.push({ id: sanitizeId(id), name, color, points, open_walls: [] });
  });

  return rooms;
}

/**
 * Extract doors and windows from <doorOrWindow> and <wall> elements.
 * SH3D represents them as objects placed in rooms; we need absolute position.
 */
function parseOpenings(doc, errors) {
  const doors = [];
  const windows = [];

  // doorOrWindow elements carry x/y (absolute SH3D coords), width, depth, height
  const openingEls = doc.querySelectorAll('doorOrWindow');

  openingEls.forEach((el, i) => {
    const x = parseFloat(el.getAttribute('x') || '0');
    const y = parseFloat(el.getAttribute('y') || '0');  // → our z
    const width = parseFloat(el.getAttribute('width') || '0');
    const depth = parseFloat(el.getAttribute('depth') || '0');
    const height = parseFloat(el.getAttribute('height') || '0');
    const angle = parseFloat(el.getAttribute('angle') || '0');
    const rawRot = Math.round((angle * 180) / Math.PI);
    const rot = ((rawRot % 360) + 360) % 360;
    const elevation = parseFloat(el.getAttribute('elevation') ?? '90');

    // Heuristic: if height >= 180 it's a door, otherwise window
    const isDoor = height >= 180;

    if (isDoor) {
      doors.push({
        x: Math.round(x),
        z: Math.round(y),
        w: Math.round(width || 90),
        h: Math.round(height || 210),
        rot,
        swing: 'in',
        entities: []
      });
    } else {
      windows.push({
        x: Math.round(x),
        z: Math.round(y),
        w: Math.round(width || 150),
        h: Math.round(height || 120),
        y: Number.isFinite(elevation) ? Math.round(elevation) : 90,
        rot,
        entities: []
      });
    }
  });

  return { doors, windows };
}

/** Convert SH3D color attribute (signed int or #AARRGGBB / #RRGGBB) to #RRGGBB. */
function normalizeColor(colorAttr) {
  if (!colorAttr) return null;
  const trimmed = String(colorAttr).trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 6) return `#${hex.toLowerCase()}`;
    if (hex.length === 8) return `#${hex.slice(2).toLowerCase()}`;
    return null;
  }
  const n = parseInt(trimmed, 10);
  if (isNaN(n)) return null;
  const r = (n >> 16) & 0xff;
  const g = (n >> 8) & 0xff;
  const b = n & 0xff;
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/** Convert arbitrary strings to safe id slugs. */
function sanitizeId(raw) {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'room';
}
