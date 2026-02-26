import { describe, it, expect } from 'vitest';
import { renderDoorSvg, renderWindowSvg, evalCondition } from './graphics-svg.js';

describe('graphics-svg.js', () => {
  describe('evalCondition', () => {
    it('returns true for undefined condition', () => {
      expect(evalCondition(undefined, {})).toBe(true);
    });
    it('evaluates simple true condition', () => {
      expect(evalCondition('isOpen', { isOpen: true, swingOut: false })).toBe(true);
    });
    it('evaluates simple false condition', () => {
      expect(evalCondition('isOpen', { isOpen: false, swingOut: false })).toBe(false);
    });
    it('evaluates negated condition', () => {
      expect(evalCondition('!isOpen', { isOpen: false })).toBe(true);
      expect(evalCondition('!isOpen', { isOpen: true })).toBe(false);
    });
    it('evaluates compound condition (both true)', () => {
      expect(evalCondition('!isOpen && swingOut', { isOpen: false, swingOut: true })).toBe(true);
    });
    it('evaluates compound condition (one false)', () => {
      expect(evalCondition('!isOpen && swingOut', { isOpen: true, swingOut: true })).toBe(false);
    });
    it('evaluates double negated compound', () => {
      expect(evalCondition('!isOpen && !swingOut', { isOpen: false, swingOut: false })).toBe(true);
      expect(evalCondition('!isOpen && !swingOut', { isOpen: false, swingOut: true })).toBe(false);
    });
  });

  describe('renderDoorSvg', () => {
    const doorTypes = ['single', 'double', 'swing-both', 'folding', 'sliding', 'custom'];

    doorTypes.forEach(type => {
      it(`renders door type "${type}" without error (closed/in)`, () => {
        const result = renderDoorSvg(type, 90, 15, false, false);
        expect(result).toBeDefined();
      });
      it(`renders door type "${type}" without error (open/out)`, () => {
        const result = renderDoorSvg(type, 90, 15, true, true);
        expect(result).toBeDefined();
      });
    });

    it('returns different output for open vs closed', () => {
      const closed = renderDoorSvg('single', 90, 15, false, false);
      const open = renderDoorSvg('single', 90, 15, true, false);
      expect(JSON.stringify(closed)).not.toEqual(JSON.stringify(open));
    });
  });

  describe('renderWindowSvg', () => {
    const windowTypes = ['standard', 'sliding', 'picture', 'picture-double', 'picture-triple', 'french', 'full-wall', 'casement', 'custom'];

    windowTypes.forEach(type => {
      it(`renders window type "${type}" without error`, () => {
        const result = renderWindowSvg(type, 150, 15);
        expect(result).toBeDefined();
      });
    });

    it('renders numeric hex colors as valid CSS color strings', () => {
      // COLORS.WINDOW_GLASS is 0xa5f3fc (numeric) — must become "#a5f3fc" in SVG output
      const result = renderWindowSvg('standard', 150, 15);
      const output = JSON.stringify(result);
      // Should NOT contain raw numeric color value
      expect(output).not.toContain('10879996');
      // Should contain the hex string equivalent
      expect(output).toContain('#a5f3fc');
    });
  });
});
