import { DIMENSIONS, FLOOR_DEFAULTS } from "../constants";
import { t } from "../i18n/index.js";
import { interiorCenter, distributePointsInPolygon } from "./polygon.js";

// WeakMap cache for memoizing room center calculations
const roomCenterCache = new WeakMap();

/**
 * Resolve config with separated floorplan and entities.
 * Expects: { floorplan: { rooms, doors, windows, floors? }, entities: [], ... }
 * - Single-floor: floorplan.rooms/doors/windows + card-level entities
 * - Multi-floor: floorplan.floors[] (rooms/doors/windows per floor) + card-level entities
 *   → entities auto-distributed to their floor by room membership
 * @param {Object} config - Card config object from setConfig()
 * @returns {Object} Config with levels and floors[]
 */
const FLOORPLAN_KEYS = ['rooms', 'doors', 'windows', 'floors', 'aesthetics'];

/**
 * Accept architectural keys at the card root (rooms/doors/windows/floors/aesthetics) and move them
 * under `floorplan:`. Never mutates the input (Lovelace passes frozen objects).
 * @returns {{ config: Object, moved: string[] }}
 */
export function normalizeCardConfig(config) {
  if (!config || typeof config !== 'object') return { config, moved: [] };
  const moved = FLOORPLAN_KEYS.filter((k) => config[k] !== undefined && config.floorplan?.[k] === undefined);
  if (moved.length === 0) return { config, moved };
  const next = { ...config, floorplan: { ...(config.floorplan || {}) } };
  for (const k of moved) {
    next.floorplan[k] = config[k];
    delete next[k];
  }
  return { config: next, moved };
}

export function resolveConfig(config) {
  if (!config) return null;

  const fp = config.floorplan || {};
  const cardEntities = config.entities || [];

  let floors;

  if (fp.floors && Array.isArray(fp.floors) && fp.floors.length > 0) {
    // ── Multi-floor: distribute card-level entities to their floor by room membership ──
    const roomFloorMap = new Map();
    fp.floors.forEach((f, i) => {
      (f.rooms || []).forEach(r => roomFloorMap.set(r.id, i));
    });

    const buckets = fp.floors.map(() => []);
    cardEntities.forEach(e => {
      const fi = (e.room && roomFloorMap.has(e.room)) ? roomFloorMap.get(e.room) : 0;
      buckets[fi].push(e);
    });

    floors = fp.floors.map((f, i) => ({
      id: f.id ?? i,
      name: f.name ?? (i === 0 ? t('common.floor.ground') : t('common.floor.name', { index: i })),
      elevation: f.elevation ?? i * FLOOR_DEFAULTS.FLOOR_HEIGHT,
      height: f.height ?? FLOOR_DEFAULTS.FLOOR_HEIGHT,
      rooms: resolveRooms(f.rooms),
      windows: resolveWindows(f.windows),
      doors: resolveDoors(f.doors),
      entities: resolveEntities(buckets[i]),
      aesthetics: resolveAesthetics(f.aesthetics),
    }));
  } else {
    // ── Single-floor ──
    floors = [
      {
        id: 0,
        name: t('common.floor.single'),
        elevation: 0,
        height: FLOOR_DEFAULTS.FLOOR_HEIGHT,
        rooms: resolveRooms(fp.rooms),
        windows: resolveWindows(fp.windows),
        doors: resolveDoors(fp.doors),
        entities: resolveEntities(cardEntities),
        aesthetics: resolveAesthetics(fp.aesthetics),
      },
    ];
  }

  floors.forEach(assignAutoPositions);
  return { ...config, levels: floors.length, floors };
}

/**
 * Entities placed in a room without explicit x/z get a deterministic, non-overlapping spot
 * inside the room polygon (config order → slot order). Stored as a non-enumerable `_autoPos`
 * (absolute cm) so serialisation and equality checks never see it.
 */
function assignAutoPositions(floor) {
  const byRoom = new Map();
  for (const ent of floor.entities) {
    if (!ent.room || !ent._autoPlace) continue;
    if (!byRoom.has(ent.room)) byRoom.set(ent.room, []);
    byRoom.get(ent.room).push(ent);
  }
  for (const room of floor.rooms) {
    const ents = byRoom.get(room.id);
    if (!ents || room.points?.length < 3) continue;
    const spots = distributePointsInPolygon(room.points, ents.length, room.center);
    ents.forEach((ent, i) => {
      Object.defineProperty(ent, '_autoPos', { value: spots[i], enumerable: false, configurable: true });
    });
  }
}

/**
 * Get effective config for a floor index (rooms, windows, doors, entities)
 * @param {Object} resolvedConfig - From resolveConfig
 * @param {number} floorIndex
 * @returns {Object} Config with floor's rooms, windows, doors, entities
 */
export function getFloorConfig(resolvedConfig, floorIndex) {
  if (!resolvedConfig?.floors?.length) return resolvedConfig;
  const idx = Math.max(0, Math.min(floorIndex, resolvedConfig.floors.length - 1));
  const floor = resolvedConfig.floors[idx];
  return {
    ...resolvedConfig,
    elevation: floor.elevation ?? 0,
    height: floor.height ?? FLOOR_DEFAULTS.FLOOR_HEIGHT,
    rooms: floor.rooms,
    windows: floor.windows,
    doors: floor.doors,
    entities: floor.entities,
    aesthetics: floor.aesthetics ?? [],
  };
}

/**
 * Calculate room center from polygon points (centroid calculation)
 * @param {Array} points - Array of [x, z] coordinate pairs
 * @returns {Object} Center coordinates {x, z}
 */
export function calculateRoomCenter(points) {
  // Vertex average (unchanged for convex rooms); L/U rooms whose average falls outside
  // the polygon get the pole of inaccessibility instead.
  return interiorCenter(points);
}

/**
 * Compute wall segment indices to draw from open_walls.
 * open_walls: indices of segments to leave open (e.g. terraces). Simpler when few are open.
 * @param {Object} room - Room config with points and optional open_walls
 * @returns {number[]} Indices of wall segments to draw
 */
function getWallIndices(room) {
  const n = room.points?.length || 0;
  const allIndices = [...Array(n).keys()];
  if (!room.open_walls || !Array.isArray(room.open_walls) || room.open_walls.length === 0) {
    return allIndices;
  }
  return allIndices.filter((i) => !room.open_walls.includes(i));
}

/**
 * Resolve room configuration with center and walls from open_walls
 * @param {Object} room - Room config object
 * @returns {Object} Resolved room config with center and walls
 */
export function resolveRoomCenter(room) {
  // Check cache first
  if (roomCenterCache.has(room)) {
    return roomCenterCache.get(room);
  }

  const center = room.center || calculateRoomCenter(room.points);
  const walls = getWallIndices(room);

  const resolved = {
    ...room,
    center,
    walls,
  };

  // Cache the resolved room
  roomCenterCache.set(room, resolved);
  return resolved;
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
 * Get entities array from door or window (supports entities[] or legacy entity_id)
 * @param {Object} item - Door or window config
 * @returns {string[]} Array of entity_id strings
 */
export function getItemEntities(item) {
  if (item.entities && Array.isArray(item.entities)) return item.entities;
  if (item.entity_id) return [item.entity_id];
  return [];
}

/**
 * Resolve window configuration with defaults
 * @param {Object} window - Window config object
 * @param {number} wallLength - Length of the wall in cm
 * @param {number} wallHeight - Height of the wall in cm (optional, defaults to DIMENSIONS.WALL_HEIGHT)
 * @returns {Object} Resolved window config
 */
export function resolveWindowConfig(
  win,
  wallLength = DIMENSIONS.DEFAULT_WALL_LENGTH,
  wallHeight = DIMENSIONS.WALL_HEIGHT
) {
  // Width resolution: explicit w, or calculate from width_percent
  let width = win.w;
  if (!width && typeof win.width_percent === "number") {
    width = (wallLength * win.width_percent) / 100;
  }
  width = width || DIMENSIONS.WINDOW_WIDTH;

  // Height resolution: explicit h, or calculate from height_percent
  let height = win.h;
  if (!height && typeof win.height_percent === "number") {
    height = (wallHeight * win.height_percent) / 100;
  }
  height = height || DIMENSIONS.WINDOW_HEIGHT;

  // Elevation (Y position from floor)
  const elevation =
    win.y !== undefined ? win.y : DIMENSIONS.WINDOW_ELEVATION;

  const entities = getItemEntities(win);

  return {
    ...win,
    w: width,
    h: height,
    y: elevation,
    window_type: win.window_type ?? 'standard',
    entities,
    ...(win.window_type === 'french' ? {
      y: win.y !== undefined ? win.y : 0,
      h: win.h || DIMENSIONS.DOOR_HEIGHT,
    } : {}),
  };
}

/**
 * Resolve entity position with defaults
 * @param {Object} entity - Entity config object
 * @returns {Object} Resolved entity config with position defaults
 */
export function resolveEntityPosition(entity) {
  const typeDefaults = DIMENSIONS.ENTITY_POSITION_DEFAULTS[entity.type] || {};
  const usedDefaultPos = entity.x === undefined && entity.z === undefined && typeDefaults.x !== undefined;

  const resolved = {
    ...entity,
    // Use explicit coordinates if provided, otherwise use type defaults
    x: entity.x !== undefined ? entity.x : typeDefaults.x,
    z: entity.z !== undefined ? entity.z : typeDefaults.z,
    // tube/lamp are new variants with their own mounting height in the 3D builder; legacy spot/strip keep the type default
    height_offset:
      entity.height_offset !== undefined
        ? entity.height_offset
        : (entity.type === 'light' && (entity.light_type === 'tube' || entity.light_type === 'lamp') ? undefined : typeDefaults.height_offset),
  };
  if (usedDefaultPos) {
    Object.defineProperty(resolved, '_defaultPos', { value: true, enumerable: false });
  }
  if (entity.x === undefined && entity.z === undefined) {
    Object.defineProperty(resolved, '_autoPlace', { value: true, enumerable: false });
  }
  return resolved;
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
  return windows.map((win) =>
    resolveWindowConfig(
      win,
      wallLengths[win.wall_id] || DIMENSIONS.DEFAULT_WALL_LENGTH
    )
  );
}

/**
 * Resolve aesthetic items with defaults
 * @param {Array} aesthetics - Array of aesthetic configs
 * @returns {Array} Array of resolved aesthetics
 */
export function resolveAesthetics(aesthetics) {
  if (!aesthetics) return [];
  return aesthetics.map(a => ({
    ...a,
    w: a.w ?? 100,
    d: a.d ?? 100,
    rot: a.rot ?? 0,
  }));
}

/**
 * Resolve door configuration with defaults
 * @param {Array} doors - Array of door configs
 * @returns {Array} Array of resolved doors with defaults
 */
export function resolveDoors(doors) {
  if (!doors) return [];
  return doors.map(d => ({
    ...d,
    door_type: d.door_type ?? 'single',
    w: d.w ?? DIMENSIONS.DOOR_WIDTH,
    h: d.h ?? DIMENSIONS.DOOR_HEIGHT,
    swing: d.swing ?? 'in',
  }));
}
