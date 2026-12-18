import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Konva before importing the module
vi.mock('konva', () => {
  class MockShape {
    constructor(props) { Object.assign(this, props); }
  }
  return {
    default: {
      Rect: class extends MockShape { constructor(p) { super(p); this._type = 'Rect'; } },
      Line: class extends MockShape { constructor(p) { super(p); this._type = 'Line'; } },
      Circle: class extends MockShape { constructor(p) { super(p); this._type = 'Circle'; } },
      Arc: class extends MockShape { constructor(p) { super(p); this._type = 'Arc'; } },
      Path: class extends MockShape { constructor(p) { super(p); this._type = 'Path'; } },
      Group: class {
        constructor() { this.children = []; }
        add(child) { this.children.push(child); }
      },
    },
  };
});

// Import AFTER mock is set up
const { renderDoorKonva, renderWindowKonva, evalCondition } = await import('./graphics-konva.js');
const Konva = (await import('konva')).default;

describe('graphics-konva.js', () => {
  let group;

  beforeEach(() => {
    group = new Konva.Group();
  });

  describe('evalCondition', () => {
    it('returns true for undefined condition', () => {
      expect(evalCondition(undefined, {})).toBe(true);
    });

    it('returns true for null condition', () => {
      expect(evalCondition(null, {})).toBe(true);
    });

    it('returns true for empty string condition', () => {
      expect(evalCondition('', {})).toBe(true);
    });

    it('evaluates simple truthy condition', () => {
      expect(evalCondition('isOpen', { isOpen: true })).toBe(true);
      expect(evalCondition('isOpen', { isOpen: false })).toBe(false);
    });

    it('evaluates negated condition', () => {
      expect(evalCondition('!isOpen', { isOpen: false })).toBe(true);
      expect(evalCondition('!isOpen', { isOpen: true })).toBe(false);
    });

    it('evaluates compound AND conditions', () => {
      expect(evalCondition('!isOpen && swingOut', { isOpen: false, swingOut: true })).toBe(true);
      expect(evalCondition('!isOpen && swingOut', { isOpen: true, swingOut: true })).toBe(false);
      expect(evalCondition('!isOpen && swingOut', { isOpen: false, swingOut: false })).toBe(false);
    });

    it('evaluates compound with all negated', () => {
      expect(evalCondition('!isOpen && !swingOut', { isOpen: false, swingOut: false })).toBe(true);
      expect(evalCondition('!isOpen && !swingOut', { isOpen: false, swingOut: true })).toBe(false);
    });

    it('evaluates compound with all positive', () => {
      expect(evalCondition('isOpen && swingOut', { isOpen: true, swingOut: true })).toBe(true);
      expect(evalCondition('isOpen && swingOut', { isOpen: false, swingOut: true })).toBe(false);
    });
  });

  describe('renderDoorKonva', () => {
    const doorTypes = ['single', 'double', 'swing-both', 'folding', 'sliding', 'custom'];

    doorTypes.forEach(type => {
      it(`renders door type "${type}" and adds shapes to group`, () => {
        renderDoorKonva(group, type, 90, 15);
        expect(group.children.length).toBeGreaterThan(0);
      });
    });

    it('applies custom stroke options', () => {
      renderDoorKonva(group, 'single', 90, 15, { stroke: '#3b82f6', strokeWidth: 3 });
      expect(group.children.length).toBeGreaterThan(0);
    });

    it('respects swing direction "in" (default)', () => {
      const groupIn = new Konva.Group();
      renderDoorKonva(groupIn, 'single', 90, 15, { swing: 'in' });
      expect(groupIn.children.length).toBeGreaterThan(0);
      // swing=in means swingOut=false → filters for !swingOut conditions
    });

    it('respects swing direction "out"', () => {
      const groupOut = new Konva.Group();
      renderDoorKonva(groupOut, 'single', 90, 15, { swing: 'out' });
      expect(groupOut.children.length).toBeGreaterThan(0);
      // swing=out means swingOut=true → filters for swingOut conditions
    });

    it('swing in vs out produces different shapes for single door', () => {
      const groupIn = new Konva.Group();
      const groupOut = new Konva.Group();
      renderDoorKonva(groupIn, 'single', 90, 15, { swing: 'in' });
      renderDoorKonva(groupOut, 'single', 90, 15, { swing: 'out' });
      // Both should have shapes
      expect(groupIn.children.length).toBeGreaterThan(0);
      expect(groupOut.children.length).toBeGreaterThan(0);
      // The arc positions differ between swing in and out
      const arcIn = groupIn.children.find(c => c._type === 'Path');
      const arcOut = groupOut.children.find(c => c._type === 'Path');
      expect(arcIn).toBeDefined();
      expect(arcOut).toBeDefined();
      // Arcs sit on opposite sides of the wall for in vs out
      expect(arcIn.data).not.toBe(arcOut.data);
    });

    it('renders correct shape types for single door (swing in)', () => {
      renderDoorKonva(group, 'single', 90, 15, { swing: 'in' });
      const types = group.children.map(c => c._type);
      expect(types).toContain('Rect');
      expect(types).toContain('Path');
    });

    it('renders correct shape types for sliding door', () => {
      renderDoorKonva(group, 'sliding', 90, 15);
      const types = group.children.map(c => c._type);
      expect(types).toContain('Rect');
      // sliding has polygon (arrow) rendered as closed Line
      expect(types).toContain('Line');
    });

    it('renders correct shape types for folding door', () => {
      renderDoorKonva(group, 'folding', 90, 15);
      const types = group.children.map(c => c._type);
      // folding has polyline and circle shapes
      expect(types).toContain('Line'); // polyline → Konva.Line
      expect(types).toContain('Circle');
    });

    it('renders correct shape types for custom door', () => {
      renderDoorKonva(group, 'custom', 90, 15);
      const types = group.children.map(c => c._type);
      // custom has rect + line
      expect(types).toContain('Rect');
      expect(types).toContain('Line');
    });

    it('uses default stroke and strokeWidth when not specified', () => {
      renderDoorKonva(group, 'custom', 90, 15);
      // custom door has a rect with no fill (fill='none' → undefined) and stroke='frame'
      const rect = group.children.find(c => c._type === 'Rect');
      expect(rect).toBeDefined();
      expect(rect.strokeWidth).toBeDefined();
    });
  });

  describe('renderWindowKonva', () => {
    const windowTypes = ['standard', 'sliding', 'picture', 'picture-double', 'picture-triple', 'french', 'full-wall', 'casement', 'custom'];

    windowTypes.forEach(type => {
      it(`renders window type "${type}" and adds shapes to group`, () => {
        renderWindowKonva(group, type, 150, 15);
        expect(group.children.length).toBeGreaterThan(0);
      });
    });

    it('applies custom stroke options', () => {
      renderWindowKonva(group, 'standard', 150, 15, { stroke: '#3b82f6', strokeWidth: 3 });
      expect(group.children.length).toBeGreaterThan(0);
    });

    it('renders standard window with expected shape types', () => {
      renderWindowKonva(group, 'standard', 150, 15);
      const types = group.children.map(c => c._type);
      // standard: sill rect, left frame rect, right frame rect, glass rect
      expect(types.filter(t => t === 'Rect').length).toBe(4);
    });

    it('renders french window with arcs', () => {
      renderWindowKonva(group, 'french', 150, 15);
      const types = group.children.map(c => c._type);
      expect(types).toContain('Path');
    });

    it('renders sliding window with polygon arrows', () => {
      renderWindowKonva(group, 'sliding', 150, 15);
      const types = group.children.map(c => c._type);
      // sliding has polygon arrows (closed Lines) and a center divider line
      expect(types).toContain('Line');
    });

    it('renders full-wall window with lines (ticks)', () => {
      renderWindowKonva(group, 'full-wall', 150, 15);
      const types = group.children.map(c => c._type);
      expect(types).toContain('Rect');
      expect(types).toContain('Line');
    });

    it('renders casement window with arc', () => {
      renderWindowKonva(group, 'casement', 150, 15);
      const types = group.children.map(c => c._type);
      expect(types).toContain('Path');
    });
  });
});
