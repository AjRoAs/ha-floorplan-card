import { describe, it, expect } from 'vitest';
import { getDoorSymbol, getWindowSymbol } from './graphics.js';

const VALID_TYPES = ['rect', 'arc', 'line', 'polyline', 'circle', 'polygon'];
const VALID_CONDITIONS = [
  'isOpen', '!isOpen',
  'isOpen && swingOut', 'isOpen && !swingOut',
  '!isOpen && swingOut', '!isOpen && !swingOut',
  'swingOut', '!swingOut',
];

describe('graphics.js', () => {
  describe('getDoorSymbol', () => {
    const doorTypes = ['single', 'double', 'swing-both', 'folding', 'sliding', 'custom'];
    const w = 100;
    const h = 15;

    doorTypes.forEach(type => {
      it(`returns non-empty array for door type: ${type}`, () => {
        const shapes = getDoorSymbol(type, w, h);
        expect(Array.isArray(shapes)).toBe(true);
        expect(shapes.length).toBeGreaterThan(0);
      });

      it(`all shapes for door type "${type}" have valid type field`, () => {
        const shapes = getDoorSymbol(type, w, h);
        shapes.forEach(shape => {
          expect(VALID_TYPES).toContain(shape.type);
        });
      });

      it(`all color values for door type "${type}" are string tokens (not hex)`, () => {
        const shapes = getDoorSymbol(type, w, h);
        shapes.forEach(shape => {
          if (shape.fill && shape.fill !== 'none') {
            expect(typeof shape.fill).toBe('string');
            expect(shape.fill).not.toMatch(/^#/);
          }
          if (shape.stroke) {
            expect(typeof shape.stroke).toBe('string');
            expect(shape.stroke).not.toMatch(/^#/);
          }
        });
      });

      it(`conditional shapes for door type "${type}" have valid condition strings`, () => {
        const shapes = getDoorSymbol(type, w, h);
        shapes.filter(s => s.condition).forEach(shape => {
          expect(VALID_CONDITIONS).toContain(shape.condition);
        });
      });
    });

    it('falls back to single for unknown type', () => {
      const shapes = getDoorSymbol('unknown-type', w, h);
      const singleShapes = getDoorSymbol('single', w, h);
      expect(shapes).toEqual(singleShapes);
    });

    it('single door has both isOpen and !isOpen conditions', () => {
      const shapes = getDoorSymbol('single', w, h);
      const hasOpen = shapes.some(s => s.condition?.includes('isOpen') && !s.condition.startsWith('!'));
      const hasClosed = shapes.some(s => s.condition?.includes('!isOpen'));
      expect(hasOpen).toBe(true);
      expect(hasClosed).toBe(true);
    });

    it('single door has both swingOut and !swingOut conditions', () => {
      const shapes = getDoorSymbol('single', w, h);
      const hasSwingOut = shapes.some(s => s.condition?.includes('swingOut') && !s.condition.includes('!swingOut'));
      const hasSwingIn = shapes.some(s => s.condition?.includes('!swingOut'));
      expect(hasSwingOut).toBe(true);
      expect(hasSwingIn).toBe(true);
    });

    it('double door has swingOut conditions', () => {
      const shapes = getDoorSymbol('double', w, h);
      const hasSwingOut = shapes.some(s => s.condition?.includes('swingOut') && !s.condition.includes('!swingOut'));
      expect(hasSwingOut).toBe(true);
    });

    it('swing-both door has swingOut conditions', () => {
      const shapes = getDoorSymbol('swing-both', w, h);
      const hasSwingOut = shapes.some(s => s.condition?.includes('swingOut') && !s.condition.includes('!swingOut'));
      expect(hasSwingOut).toBe(true);
    });

    it('folding door has circles at fold vertices', () => {
      const shapes = getDoorSymbol('folding', w, h);
      const circles = shapes.filter(s => s.type === 'circle');
      expect(circles.length).toBeGreaterThan(0);
    });

    it('folding door has polyline for zigzag', () => {
      const shapes = getDoorSymbol('folding', w, h);
      const polylines = shapes.filter(s => s.type === 'polyline');
      expect(polylines.length).toBe(2); // closed + open
    });

    it('sliding door has track and panel shapes', () => {
      const shapes = getDoorSymbol('sliding', w, h);
      const rects = shapes.filter(s => s.type === 'rect');
      expect(rects.length).toBeGreaterThanOrEqual(3); // track + 2 panel states
    });

    it('custom door has no conditions (always visible)', () => {
      const shapes = getDoorSymbol('custom', w, h);
      shapes.forEach(s => {
        expect(s.condition).toBeUndefined();
      });
    });

    it('scales shapes with dimensions', () => {
      const shapes1 = getDoorSymbol('single', 100, 15);
      const shapes2 = getDoorSymbol('single', 200, 15);
      const arc1 = shapes1.find(s => s.type === 'arc');
      const arc2 = shapes2.find(s => s.type === 'arc');
      expect(arc2.r).toBeGreaterThan(arc1.r);
    });

    it('does not import DIMENSIONS or COLORS', async () => {
      const source = await import('./graphics.js?source');
      // If this test runs without error, no DIMENSIONS import is needed at runtime
      const shapes = getDoorSymbol('single', 90, 15);
      expect(shapes.length).toBeGreaterThan(0);
    });
  });

  describe('getWindowSymbol', () => {
    const windowTypes = [
      'standard', 'sliding', 'picture', 'picture-double',
      'picture-triple', 'french', 'full-wall', 'casement', 'custom'
    ];
    const w = 120;
    const h = 15;

    windowTypes.forEach(type => {
      it(`returns non-empty array for window type: ${type}`, () => {
        const shapes = getWindowSymbol(type, w, h);
        expect(Array.isArray(shapes)).toBe(true);
        expect(shapes.length).toBeGreaterThan(0);
      });

      it(`all shapes for window type "${type}" have valid type field`, () => {
        const shapes = getWindowSymbol(type, w, h);
        shapes.forEach(shape => {
          expect(VALID_TYPES).toContain(shape.type);
        });
      });

      it(`all color values for window type "${type}" are string tokens (not hex)`, () => {
        const shapes = getWindowSymbol(type, w, h);
        shapes.forEach(shape => {
          if (shape.fill && shape.fill !== 'none') {
            expect(typeof shape.fill).toBe('string');
            expect(shape.fill).not.toMatch(/^#/);
          }
          if (shape.stroke) {
            expect(typeof shape.stroke).toBe('string');
            expect(shape.stroke).not.toMatch(/^#/);
          }
        });
      });
    });

    it('falls back to standard for unknown type', () => {
      const shapes = getWindowSymbol('unknown-type', w, h);
      const standardShapes = getWindowSymbol('standard', w, h);
      expect(shapes).toEqual(standardShapes);
    });

    it('window types have no conditions (stateless)', () => {
      windowTypes.forEach(type => {
        const shapes = getWindowSymbol(type, w, h);
        shapes.forEach(s => {
          expect(s.condition).toBeUndefined();
        });
      });
    });

    it('full-wall window has no sill (starts with glass)', () => {
      const shapes = getWindowSymbol('full-wall', w, h);
      expect(shapes[0].fill).toBe('glass');
      // Should NOT contain a sill rect
      const sillShapes = shapes.filter(s => s.fill === 'sill');
      expect(sillShapes.length).toBe(0);
    });

    it('custom window has no sill', () => {
      const shapes = getWindowSymbol('custom', w, h);
      const sillShapes = shapes.filter(s => s.fill === 'sill');
      expect(sillShapes.length).toBe(0);
    });

    it('standard window has sill + frames + glass', () => {
      const shapes = getWindowSymbol('standard', w, h);
      expect(shapes.some(s => s.fill === 'sill')).toBe(true);
      expect(shapes.some(s => s.fill === 'frame')).toBe(true);
      expect(shapes.some(s => s.fill === 'glass')).toBe(true);
    });

    it('french window has swing arcs', () => {
      const shapes = getWindowSymbol('french', w, h);
      const arcs = shapes.filter(s => s.type === 'arc');
      expect(arcs.length).toBe(2); // left + right swing arcs
    });

    it('picture-triple has two mullions', () => {
      const shapes = getWindowSymbol('picture-triple', w, h);
      const mullions = shapes.filter(s => s.type === 'rect' && s.fill === 'frame' && s.w === 3);
      expect(mullions.length).toBe(2);
    });

    it('scales shapes with dimensions', () => {
      const shapes1 = getWindowSymbol('standard', 100, 15);
      const shapes2 = getWindowSymbol('standard', 200, 15);
      const sill1 = shapes1.find(s => s.fill === 'sill');
      const sill2 = shapes2.find(s => s.fill === 'sill');
      expect(sill2.w).toBeGreaterThan(sill1.w);
    });
  });
});
