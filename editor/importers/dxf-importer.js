/**
 * DXF importer.
 *
 * Reads a DXF file string and extracts:
 *   - LWPOLYLINE / POLYLINE / LINE entities as room candidates
 *   - INSERT entities (blocks) for door/window annotations
 *
 * Strategy:
 *   - Closed LWPOLYLINE → room polygon
 *   - Unclosed or open polylines with ≥2 segments → ignored (furniture, etc.)
 *   - Block names containing "door" → door
 *   - Block names containing "window" / "win" → window
 *
 * Units: DXF files can be in any unit. We attempt to auto-detect via $INSUNITS
 * header and convert to cm. Falls back to 1:1 (assuming cm already).
 *
 * Output: floorplan-only config (no entities).
 */

import DxfParser from 'dxf-parser';

// $INSUNITS codes → factor to convert to cm
const INSUNITS_TO_CM = {
  0: 1,     // Unitless — assume cm
  1: 2.54,  // Inches
  2: 30.48, // Feet
  4: 0.1,   // mm
  5: 1,     // cm (native)
  6: 100,   // m (1 m = 100 cm)
  14: 10,   // dm (1 dm = 10 cm)
};

/**
 * Parse a DXF text string into floorplan data.
 * @param {string} dxfText
 * @returns {{ rooms: Object[], doors: Object[], windows: Object[], errors: string[] }}
 */
export function importDXF(dxfText) {
  const errors = [];

  let dxf;
  try {
    const parser = new DxfParser();
    dxf = parser.parseSync(dxfText);
  } catch (e) {
    return { rooms: [], doors: [], windows: [], errors: [`DXF: Parse error: ${e.message}`] };
  }

  if (!dxf || !dxf.entities) {
    return { rooms: [], doors: [], windows: [], errors: ['DXF: No entities found'] };
  }

  // Determine unit scale factor
  const insunits = dxf.header && dxf.header.$INSUNITS ? dxf.header.$INSUNITS : 0;
  const scale = INSUNITS_TO_CM[insunits] ?? 1;

  const rooms = [];
  const doors = [];
  const windows = [];
  let roomIdx = 0;
  let doorIdx = 0;
  let windowIdx = 0;

  for (const entity of dxf.entities) {
    switch (entity.type) {
      case 'LWPOLYLINE':
      case 'POLYLINE': {
        if (!entity.shape) break; // not closed — skip
        const vertices = (entity.vertices || entity.points || []);
        if (vertices.length < 3) break;

        const points = vertices.map(v => [
          Math.round(v.x * scale),
          Math.round(v.y * scale)
        ]);

        const id = `room_${++roomIdx}`;
        const layerName = entity.layer || '';
        const name = layerName || id;

        rooms.push({
          id,
          name,
          color: '#e2e8f0',
          points,
          open_walls: []
        });
        break;
      }

      case 'INSERT': {
        // Block insertion — detect doors and windows by block name
        const blockName = (entity.name || '').toLowerCase();
        const x = Math.round((entity.position?.x || 0) * scale);
        const z = Math.round((entity.position?.y || 0) * scale);
        const rot = Math.round(entity.rotation || 0);

        if (blockName.includes('door') || blockName.includes('puerta')) {
          doors.push({
            x, z,
            w: 90, h: 210,
            rot,
            swing: 'in',
            entities: []
          });
          doorIdx++;
        } else if (blockName.includes('window') || blockName.includes('win') || blockName.includes('ventana')) {
          windows.push({
            x, z,
            w: 150, h: 120,
            y: 90,
            rot,
            entities: []
          });
          windowIdx++;
        }
        break;
      }

      default:
        break;
    }
  }

  if (rooms.length === 0) {
    errors.push('DXF: No closed polylines found — no rooms could be extracted');
  }

  return { rooms, doors, windows, errors };
}
