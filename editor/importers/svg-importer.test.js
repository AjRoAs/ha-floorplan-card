import { describe, it, expect } from 'vitest';
import { importSVG } from './svg-importer.js';

// ── SVG fixtures ──────────────────────────────────────────────────────────────

function makeSVG(inner, viewBox = '0 0 800 600') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="800" height="600">${inner}</svg>`;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('importSVG', () => {
  it('should return error for invalid SVG', () => {
    const { rooms, errors } = importSVG('not svg at all');
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should return error for empty SVG (no rooms found)', () => {
    const { rooms, errors } = importSVG(makeSVG(''));
    expect(rooms).toHaveLength(0);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('No room polygons');
  });

  it('should parse a <polygon> as a room', () => {
    const svg = makeSVG(`
      <polygon id="living" points="0,600 400,600 400,300 0,300" fill="#e2e8f0"/>
    `);
    const { rooms, errors } = importSVG(svg);
    expect(errors).toEqual([]);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].id).toBe('living');
    expect(rooms[0].name).toBe('living');
    expect(rooms[0].color).toBe('#e2e8f0');
    expect(rooms[0].open_walls).toEqual([]);
  });

  it('should flip Y coordinate (SVG top-left → floorplan bottom-left)', () => {
    // SVG point (0, 600) with canvas height 600 → floorplan (0, 0) bottom-left
    // SVG point (400, 0) with canvas height 600 → floorplan (400, 600)
    const svg = makeSVG(`
      <polygon id="r1" points="0,600 400,600 400,300 0,300"/>
    `, '0 0 800 600');
    const { rooms } = importSVG(svg);
    // SVG y=600 → floorplan z = 600 - 600 = 0
    // SVG y=300 → floorplan z = 600 - 300 = 300
    expect(rooms[0].points[0]).toEqual([0, 0]);
    expect(rooms[0].points[2]).toEqual([400, 300]);
  });

  it('should apply scaleFactor to coordinates', () => {
    const svg = makeSVG(`
      <polygon id="r1" points="0,100 100,100 100,0 0,0"/>
    `, '0 0 100 100');
    const { rooms } = importSVG(svg, { scaleFactor: 2 });
    expect(rooms[0].points[1][0]).toBe(200); // 100 * 2
  });

  it('should parse multiple polygons as separate rooms', () => {
    const svg = makeSVG(`
      <polygon id="living" points="0,600 400,600 400,300 0,300"/>
      <polygon id="kitchen" points="400,600 700,600 700,300 400,300"/>
    `);
    const { rooms } = importSVG(svg);
    expect(rooms).toHaveLength(2);
    expect(rooms[0].id).toBe('living');
    expect(rooms[1].id).toBe('kitchen');
  });

  it('should generate id for polygon without id attribute', () => {
    const svg = makeSVG(`
      <polygon points="0,600 400,600 400,300 0,300"/>
    `);
    const { rooms } = importSVG(svg);
    expect(rooms[0].id).toBeTruthy();
  });

  it('should parse a <rect> with id "door" as a door', () => {
    const svg = makeSVG(`
      <polygon id="r1" points="0,600 400,600 400,300 0,300"/>
      <rect id="door1" x="190" y="300" width="90" height="15"/>
    `);
    const { rooms, doors, windows } = importSVG(svg);
    expect(rooms).toHaveLength(1);
    expect(doors).toHaveLength(1);
    expect(windows).toHaveLength(0);
    expect(doors[0].swing).toBe('in');
    expect(doors[0].w).toBe(90);
  });

  it('should parse a <rect> with class "window" as a window', () => {
    const svg = makeSVG(`
      <polygon id="r1" points="0,600 400,600 400,300 0,300"/>
      <rect class="window" x="0" y="200" width="150" height="10"/>
    `);
    const { rooms, windows, doors } = importSVG(svg);
    expect(windows).toHaveLength(1);
    expect(doors).toHaveLength(0);
    expect(windows[0].y).toBe(90);
    expect(windows[0].w).toBe(150);
  });

  it('should parse a closed <path> as a room', () => {
    const svg = makeSVG(`
      <path id="bedroom" d="M 0 300 L 300 300 L 300 0 L 0 0 Z" fill="#fef3c7"/>
    `, '0 0 300 300');
    const { rooms, errors } = importSVG(svg);
    expect(errors).toEqual([]);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].id).toBe('bedroom');
    expect(rooms[0].color).toBe('#fef3c7');
    expect(rooms[0].points).toHaveLength(4);
  });

  it('should ignore a path labeled as door', () => {
    const svg = makeSVG(`
      <polygon id="r1" points="0,600 400,600 400,300 0,300"/>
      <path id="door_arc" d="M 100 300 L 190 300 L 190 390 Z" fill="none"/>
    `);
    const { rooms, doors } = importSVG(svg);
    expect(rooms).toHaveLength(1);
    // Door arc path should not appear as a room
    expect(rooms[0].id).toBe('r1');
  });

  it('should extract fill color from polygon', () => {
    const svg = makeSVG(`
      <polygon id="r1" points="0,600 400,600 400,300 0,300" fill="#fce7f3"/>
    `);
    const { rooms } = importSVG(svg);
    expect(rooms[0].color).toBe('#fce7f3');
  });

  it('should default room color when fill is none', () => {
    const svg = makeSVG(`
      <polygon id="r1" points="0,600 400,600 400,300 0,300" fill="none"/>
    `);
    const { rooms } = importSVG(svg);
    expect(rooms[0].color).toBe('#e2e8f0');
  });

  it('should handle viewBox-based canvas height correctly', () => {
    // viewBox="0 0 500 400" → canvasHeight=400
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 400">
      <polygon id="r1" points="0,400 200,400 200,200 0,200"/>
    </svg>`;
    const { rooms } = importSVG(svg);
    // y=400 → z = 400-400 = 0; y=200 → z = 400-200 = 200
    expect(rooms[0].points[0]).toEqual([0, 0]);
    expect(rooms[0].points[2]).toEqual([200, 200]);
  });
});
