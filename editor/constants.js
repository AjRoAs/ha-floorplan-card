/**
 * Shared constants for the editor module.
 */

/** Wall thickness in 2D plan view (matches card rendering) */
export const WALL_THICKNESS_2D = 15;

/** Multi-floor defaults (mirrors src/constants.js FLOOR_DEFAULTS) */
export const FLOOR_DEFAULTS = {
  FLOOR_HEIGHT: 300,        // cm — total height per floor (slab to slab)
  FLOOR_SLAB_THICKNESS: 20, // cm — concrete slab between floors
};

/** Door dimensions (mirrors src/constants.js DIMENSIONS) */
export const DOOR_WIDTH = 90;
export const DOOR_HEIGHT = 210;

/** Window dimensions (mirrors src/constants.js DIMENSIONS) */
export const WINDOW_HEIGHT = 120;
export const WINDOW_WIDTH = 150;
export const WINDOW_ELEVATION = 90;
