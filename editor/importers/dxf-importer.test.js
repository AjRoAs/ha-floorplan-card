import { describe, it, expect } from 'vitest';
import { importDXF } from './dxf-importer.js';

// Minimal DXF fixtures ────────────────────────────────────────────────────────

/**
 * Builds a minimal DXF text with LWPOLYLINE entities.
 * @param {Array<{vertices: Array<{x,y}>, closed: boolean, layer?: string}>} polylines
 * @param {number} [insunits] - $INSUNITS header value (default 5 = cm)
 * @param {Array<{name: string, x: number, y: number, rotation?: number}>} [inserts]
 */
function buildDXF(polylines = [], insunits = 5, inserts = []) {
  const header = `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n${insunits}\n0\nENDSEC\n`;

  let entities = `0\nSECTION\n2\nENTITIES\n`;

  for (const poly of polylines) {
    const flags = poly.closed ? 1 : 0;
    entities += `0\nLWPOLYLINE\n8\n${poly.layer || '0'}\n70\n${flags}\n90\n${poly.vertices.length}\n`;
    for (const v of poly.vertices) {
      entities += `10\n${v.x}\n20\n${v.y}\n`;
    }
  }

  for (const ins of inserts) {
    entities += `0\nINSERT\n2\n${ins.name}\n10\n${ins.x}\n20\n${ins.y}\n50\n${ins.rotation || 0}\n`;
  }

  entities += `0\nENDSEC\n0\nEOF\n`;
  return header + entities;
}

// Tests ────────────────────────────────────────────────────────────────────────

describe('importDXF', () => {
  it('should return error for completely invalid DXF', () => {
    const { rooms, errors } = importDXF('not a dxf file at all');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('DXF:');
  });

  it('should parse a single closed LWPOLYLINE as a room', () => {
    const dxf = buildDXF([{
      closed: true,
      vertices: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }]
    }]);
    const { rooms, doors, windows, errors } = importDXF(dxf);
    expect(errors).toEqual([]);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].id).toBe('room_1');
    expect(rooms[0].points).toEqual([[0, 0], [400, 0], [400, 300], [0, 300]]);
    expect(rooms[0].open_walls).toEqual([]);
    expect(doors).toHaveLength(0);
    expect(windows).toHaveLength(0);
  });

  it('should parse multiple closed polylines as separate rooms', () => {
    const dxf = buildDXF([
      { closed: true, vertices: [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 200 }, { x: 0, y: 200 }] },
      { closed: true, vertices: [{ x: 300, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 200 }, { x: 300, y: 200 }] }
    ]);
    const { rooms, errors } = importDXF(dxf);
    expect(errors).toEqual([]);
    expect(rooms).toHaveLength(2);
    expect(rooms[0].id).toBe('room_1');
    expect(rooms[1].id).toBe('room_2');
  });

  it('should skip open (non-closed) polylines', () => {
    const dxf = buildDXF([{
      closed: false,
      vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]
    }]);
    const { rooms, errors } = importDXF(dxf);
    expect(rooms).toHaveLength(0);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('No closed polylines');
  });

  it('should use layer name as room name', () => {
    const dxf = buildDXF([{
      closed: true,
      layer: 'LIVING',
      vertices: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }]
    }]);
    const { rooms } = importDXF(dxf);
    expect(rooms[0].name).toBe('LIVING');
  });

  it('should parse INSERT block named "door" as a door', () => {
    const dxf = buildDXF(
      [{ closed: true, vertices: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }] }],
      5,
      [{ name: 'DOOR_90', x: 200, y: 0, rotation: 90 }]
    );
    const { doors, windows, errors } = importDXF(dxf);
    expect(errors).toEqual([]);
    expect(doors).toHaveLength(1);
    expect(doors[0].x).toBe(200);
    expect(doors[0].z).toBe(0);
    expect(doors[0].rot).toBe(90);
    expect(doors[0].swing).toBe('in');
    expect(windows).toHaveLength(0);
  });

  it('should parse INSERT block named "window" as a window', () => {
    const dxf = buildDXF(
      [{ closed: true, vertices: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }] }],
      5,
      [{ name: 'WINDOW_150', x: 100, y: 300 }]
    );
    const { windows, doors } = importDXF(dxf);
    expect(windows).toHaveLength(1);
    expect(windows[0].x).toBe(100);
    expect(windows[0].z).toBe(300);
    expect(windows[0].y).toBe(90);
    expect(doors).toHaveLength(0);
  });

  it('should apply unit conversion for inches ($INSUNITS=1)', () => {
    // Room 10" x 8" = 25.4cm x 20.32cm ≈ 25 x 20 (rounded)
    const dxf = buildDXF([{
      closed: true,
      vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 0, y: 8 }]
    }], 1); // $INSUNITS = 1 (inches)
    const { rooms } = importDXF(dxf);
    expect(rooms[0].points[1][0]).toBe(Math.round(10 * 2.54)); // 25
    expect(rooms[0].points[2][1]).toBe(Math.round(8 * 2.54));  // 20
  });

  it('should apply unit conversion for mm ($INSUNITS=4)', () => {
    const dxf = buildDXF([{
      closed: true,
      vertices: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }]
    }], 4); // mm
    const { rooms } = importDXF(dxf);
    // 4000mm * 0.1 = 400cm
    expect(rooms[0].points[1][0]).toBe(400);
    expect(rooms[0].points[2][1]).toBe(300);
  });

  it('should assign default room color', () => {
    const dxf = buildDXF([{
      closed: true,
      vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]
    }]);
    const { rooms } = importDXF(dxf);
    expect(rooms[0].color).toBe('#e2e8f0');
  });
});
