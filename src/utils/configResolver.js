import { DIMENSIONS } from '../constants';

/**
 * Calculate room center from polygon points (centroid calculation)
 * @param {Array} points - Array of [x, z] coordinate pairs
 * @returns {Object} Center coordinates {x, z}
 */
export function calculateRoomCenter(points) {
  if (!points || points.length === 0) return { x: 0, z: 0 };
  
  // Calculate centroid of polygon
  let sumX = 0, sumZ = 0;
  points.forEach(([x, z]) => {
    sumX += x;
    sumZ += z;
  });
  
  return {
    x: sumX / points.length,
    z: sumZ / points.length
  };
}

/**
 * Resolve room configuration with auto-calculated center if not provided
 * @param {Object} room - Room config object
 * @returns {Object} Resolved room config with center
 */
export function resolveRoomCenter(room) {
  // If center is explicitly provided, use it; otherwise calculate from points
  const center = room.center || calculateRoomCenter(room.points);
  
  return {
    ...room,
    center
  };
}

/**
 * Resolve all rooms in config
 * @param {Array} rooms - Array of room configs
 * @returns {Array} Array of resolved rooms with centers
 */
export function resolveRooms(rooms) {
  if (!rooms) return [];
  return rooms.map(resolveRoomCenter);
}

/**
 * Resolve window configuration with defaults
 * @param {Object} window - Window config object
 * @param {number} wallLength - Length of the wall in cm
 * @param {number} wallHeight - Height of the wall in cm (optional, defaults to DIMENSIONS.WALL_HEIGHT)
 * @returns {Object} Resolved window config
 */
export function resolveWindowConfig(window, wallLength = DIMENSIONS.DEFAULT_WALL_LENGTH, wallHeight = DIMENSIONS.WALL_HEIGHT) {
  // Width resolution: explicit w, or calculate from width_percent
  let width = window.w;
  if (!width && typeof window.width_percent === 'number') {
    width = (wallLength * window.width_percent) / 100;
  }
  width = width || DIMENSIONS.WINDOW_WIDTH;
  
  // Height resolution: explicit h, or calculate from height_percent
  let height = window.h;
  if (!height && typeof window.height_percent === 'number') {
    height = (wallHeight * window.height_percent) / 100;
  }
  height = height || DIMENSIONS.WINDOW_HEIGHT;
  
  // Elevation (Y position from floor)
  const elevation = window.y !== undefined ? window.y : DIMENSIONS.WINDOW_ELEVATION;
  
  return {
    ...window,
    w: width,
    h: height,
    y: elevation
  };
}

/**
 * Resolve entity position with defaults
 * @param {Object} entity - Entity config object
 * @returns {Object} Resolved entity config with position defaults
 */
export function resolveEntityPosition(entity) {
  const typeDefaults = DIMENSIONS.ENTITY_POSITION_DEFAULTS[entity.type] || {};
  
  return {
    ...entity,
    // Use explicit coordinates if provided, otherwise use type defaults
    x: entity.x !== undefined ? entity.x : typeDefaults.x,
    z: entity.z !== undefined ? entity.z : typeDefaults.z,
    height_offset: entity.height_offset !== undefined ? entity.height_offset : typeDefaults.height_offset
  };
}

/**
 * Resolve all entities in config
 * @param {Array} entities - Array of entity configs
 * @returns {Array} Array of resolved entities
 */
export function resolveEntities(entities) {
  if (!entities) return [];
  return entities.map(resolveEntityPosition);
}

/**
 * Resolve all windows in config
 * @param {Array} windows - Array of window configs
 * @param {Object} wallLengths - Map of wall IDs to lengths (optional)
 * @returns {Array} Array of resolved windows
 */
export function resolveWindows(windows, wallLengths = {}) {
  if (!windows) return [];
  return windows.map(win => resolveWindowConfig(win, wallLengths[win.wall_id] || DIMENSIONS.DEFAULT_WALL_LENGTH));
}
