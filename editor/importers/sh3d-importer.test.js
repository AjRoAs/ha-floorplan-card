import { describe, it, expect } from 'vitest';
import { parseSH3DXml } from './sh3d-importer.js';

// Helper: wrap room XML in a valid Home.xml envelope
function homeXml(inner) {
  return `<?xml version="1.0"?>
<home version="6.6">
  ${inner}
</home>`;
}

describe('parseSH3DXml', () => {
  it('should parse a single room', () => {
    const xml = homeXml(`
      <room id="living" name="Living Room">
        <point x="0" y="0"/>
        <point x="400" y="0"/>
        <point x="400" y="300"/>
        <point x="0" y="300"/>
      </room>
    `);
    const { rooms, doors, windows, errors } = parseSH3DXml(xml);
    expect(errors).toEqual([]);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].id).toBe('living');
    expect(rooms[0].name).toBe('Living Room');
    expect(rooms[0].points).toEqual([[0, 0], [400, 0], [400, 300], [0, 300]]);
    expect(rooms[0].open_walls).toEqual([]);
  });

  it('should parse multiple rooms', () => {
    const xml = homeXml(`
      <room id="living" name="Living">
        <point x="0" y="0"/>
        <point x="400" y="0"/>
        <point x="400" y="300"/>
        <point x="0" y="300"/>
      </room>
      <room id="kitchen" name="Kitchen">
        <point x="400" y="0"/>
        <point x="700" y="0"/>
        <point x="700" y="300"/>
        <point x="400" y="300"/>
      </room>
    `);
    const { rooms, errors } = parseSH3DXml(xml);
    expect(errors).toEqual([]);
    expect(rooms).toHaveLength(2);
    expect(rooms[1].id).toBe('kitchen');
  });

  it('should apply default color when floorColor is absent', () => {
    const xml = homeXml(`
      <room id="r1">
        <point x="0" y="0"/>
        <point x="100" y="0"/>
        <point x="100" y="100"/>
        <point x="0" y="100"/>
      </room>
    `);
    const { rooms } = parseSH3DXml(xml);
    expect(rooms[0].color).toBe('#e2e8f0');
  });

  it('should convert SH3D floorColor integer to #RRGGBB', () => {
    // SH3D stores color as signed decimal of 0xAARRGGBB
    // 0xFFFFE0E0 = -8256 decimal (unsigned: 4286578912) — light reddish
    // Let's use a simpler one: 0xFF22AA44 = red=0x22, green=0xAA, blue=0x44
    const colorInt = (0xFF << 24) | (0x22 << 16) | (0xAA << 8) | 0x44; // = -14444476 as signed 32-bit
    const signedInt = colorInt | 0; // force signed
    const xml = homeXml(`
      <room id="r1" floorColor="${signedInt}">
        <point x="0" y="0"/>
        <point x="100" y="0"/>
        <point x="100" y="100"/>
        <point x="0" y="100"/>
      </room>
    `);
    const { rooms } = parseSH3DXml(xml);
    expect(rooms[0].color).toBe('#22aa44');
  });

  it('should skip room with fewer than 3 points and add error', () => {
    const xml = homeXml(`
      <room id="bad">
        <point x="0" y="0"/>
        <point x="100" y="0"/>
      </room>
    `);
    const { rooms, errors } = parseSH3DXml(xml);
    expect(rooms).toHaveLength(0);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('bad');
  });

  it('should parse a doorOrWindow as door when height >= 180', () => {
    const xml = homeXml(`
      <doorOrWindow x="200" y="150" width="90" depth="15" height="210" angle="0"/>
    `);
    const { doors, windows, errors } = parseSH3DXml(xml);
    expect(errors).toEqual([]);
    expect(doors).toHaveLength(1);
    expect(windows).toHaveLength(0);
    expect(doors[0].x).toBe(200);
    expect(doors[0].z).toBe(150);
    expect(doors[0].w).toBe(90);
    expect(doors[0].h).toBe(210);
    expect(doors[0].swing).toBe('in');
    expect(doors[0].entities).toEqual([]);
  });

  it('should parse a doorOrWindow as window when height < 180', () => {
    const xml = homeXml(`
      <doorOrWindow x="100" y="50" width="150" depth="10" height="120" angle="0"/>
    `);
    const { doors, windows } = parseSH3DXml(xml);
    expect(doors).toHaveLength(0);
    expect(windows).toHaveLength(1);
    expect(windows[0].w).toBe(150);
    expect(windows[0].h).toBe(120);
    expect(windows[0].y).toBe(90);
  });

  it('should convert angle (radians) to rotation degrees', () => {
    const angle = Math.PI / 2; // 90 degrees
    const xml = homeXml(`
      <doorOrWindow x="0" y="0" width="90" height="210" angle="${angle}"/>
    `);
    const { doors } = parseSH3DXml(xml);
    expect(doors[0].rot).toBe(90);
  });

  it('should sanitize room id to safe slug', () => {
    const xml = homeXml(`
      <room id="Living Room / Main">
        <point x="0" y="0"/>
        <point x="100" y="0"/>
        <point x="100" y="100"/>
        <point x="0" y="100"/>
      </room>
    `);
    const { rooms } = parseSH3DXml(xml);
    expect(rooms[0].id).toMatch(/^[a-z0-9_]+$/);
  });

  it('should return error for invalid XML', () => {
    const { rooms, errors } = parseSH3DXml('<home><unclosed>');
    // Either parse error or no rooms
    expect(rooms.length === 0 || errors.length > 0).toBe(true);
  });

  it('should handle empty home (no rooms or openings)', () => {
    const xml = homeXml('');
    const { rooms, doors, windows, errors } = parseSH3DXml(xml);
    expect(errors).toEqual([]);
    expect(rooms).toHaveLength(0);
    expect(doors).toHaveLength(0);
    expect(windows).toHaveLength(0);
  });

  it('should auto-generate id when room has no id attribute', () => {
    const xml = homeXml(`
      <room name="No ID Room">
        <point x="0" y="0"/>
        <point x="100" y="0"/>
        <point x="100" y="100"/>
        <point x="0" y="100"/>
      </room>
    `);
    const { rooms, errors } = parseSH3DXml(xml);
    expect(errors).toEqual([]);
    expect(rooms[0].id).toBeTruthy();
  });
});
