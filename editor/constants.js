/**
 * Shared constants for the editor module.
 * Re-exported directly from src/constants.js to maintain a single source of truth.
 */
import { DIMENSIONS, FLOOR_DEFAULTS as SRC_FLOOR_DEFAULTS } from '../src/constants.js';

/** Wall thickness in 2D plan view (matches card rendering) */
export const WALL_THICKNESS_2D = DIMENSIONS.WALL_THICKNESS;

/** Multi-floor defaults */
export const FLOOR_DEFAULTS = SRC_FLOOR_DEFAULTS;

/** Door dimensions */
export const DOOR_WIDTH = DIMENSIONS.DOOR_WIDTH;
export const DOOR_HEIGHT = DIMENSIONS.DOOR_HEIGHT;

/** Window dimensions */
export const WINDOW_HEIGHT = DIMENSIONS.WINDOW_HEIGHT;
export const WINDOW_WIDTH = DIMENSIONS.WINDOW_WIDTH;
export const WINDOW_ELEVATION = DIMENSIONS.WINDOW_ELEVATION;
