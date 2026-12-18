/**
 * Shared logic between 2D and 3D floorplan views.
 *
 * Extracted to eliminate duplication in floorplan-view-2d.js and floorplan-view-3d.js.
 * Each function is pure (no side effects) and renderer-agnostic.
 */

import { DIMENSIONS } from '../constants.js';
import { resolveEntityPosition, getItemEntities } from './configResolver.js';
import { getHeatmapColor, inferSensorType } from './luts.js';

// ─── Room Geometry ──────────────────────────────────────────────────────────

/**
 * Calculate the minimum X and Z bounds of a room's points.
 * @param {{ points: number[][] }} room
 * @returns {{ minX: number, minZ: number }}
 */
export function getRoomMinBounds(room) {
  let minX = Infinity;
  let minZ = Infinity;
  for (const p of room.points) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minZ) minZ = p[1];
  }
  return { minX, minZ };
}

// ─── Entity Position ────────────────────────────────────────────────────────

/**
 * Resolve entity world position given a room map.
 *
 * Applies default positions from ENTITY_POSITION_DEFAULTS, then converts
 * relative coordinates to absolute world coordinates using room bounds.
 *
 * When the entity has no user-specified x/z and the room has a center,
 * the room center is used as the entity position (preferred over defaults).
 *
 * @param {object} entity - Raw entity config (from config.entities)
 * @param {Map<string, object>} roomMap - Map of room ID → room object
 * @returns {{ resolvedEnt: object, x: number, z: number, valid: boolean }}
 */
export function resolveEntityWorldPosition(entity, roomMap) {
  const resolvedEnt = resolveEntityPosition(entity);

  if (!resolvedEnt.room) {
    if (typeof resolvedEnt.x === 'number' && typeof resolvedEnt.z === 'number') {
      return { resolvedEnt, x: resolvedEnt.x, z: resolvedEnt.z, valid: true };
    }
    return { resolvedEnt, x: 0, z: 0, valid: false };
  }

  const room = roomMap.get(resolvedEnt.room);
  if (!room) return { resolvedEnt, x: 0, z: 0, valid: false };

  // Slot assigned by resolveConfig for entities without x/z (non-overlapping distribution)
  if (entity._autoPos) {
    return { resolvedEnt, x: entity._autoPos.x, z: entity._autoPos.z, valid: true };
  }

  const { minX, minZ } = getRoomMinBounds(room);

  const defaults = DIMENSIONS.ENTITY_POSITION_DEFAULTS[resolvedEnt.type];
  const isDefaultPosition = Boolean(entity._defaultPos || resolvedEnt._defaultPos)
    || (defaults && !entity.x && !entity.z && resolvedEnt.x === defaults.x);

  let x, z;

  if (typeof resolvedEnt.x === 'number' && typeof resolvedEnt.z === 'number') {
    if (isDefaultPosition && room.center) {
      x = room.center.x;
      z = room.center.z;
    } else {
      x = minX + resolvedEnt.x;
      z = minZ + resolvedEnt.z;
    }
  } else if (room.center) {
    x = room.center.x;
    z = room.center.z;
  } else {
    x = minX + DIMENSIONS.ROOM_CENTER_FALLBACK_OFFSET;
    z = minZ + DIMENSIONS.ROOM_CENTER_FALLBACK_OFFSET;
  }

  return { resolvedEnt, x, z, valid: true };
}

// ─── Exterior Sensor ────────────────────────────────────────────────────────

/**
 * Find the exterior sensor and its current value from entity states.
 *
 * @param {object[]} configEntities - Array of entity configs
 * @param {object} entitiesState - HA entity states keyed by entity_id
 * @returns {{ sensor: object|null, value: number }} value is NaN if unavailable
 */
export function findExteriorSensorValue(configEntities, entitiesState, sensorType = null) {
  const candidates = (configEntities || []).filter(
    e => e.type === 'sensor'
      && (e.entity_id.includes('exterior') || e.entity_id.includes('outdoor'))
  );
  if (!candidates.length || !entitiesState) {
    return { sensor: null, value: NaN };
  }
  let sensor = null;
  if (sensorType) {
    sensor = candidates.find(e => {
      const st = entitiesState[e.entity_id];
      const detected = inferSensorType(e.entity_id, st?.attributes?.device_class);
      return detected === sensorType;
    }) || null;
  } else {
    sensor = candidates[0];
  }
  if (!sensor || !entitiesState[sensor.entity_id]) {
    return { sensor: null, value: NaN };
  }
  return { sensor, value: parseFloat(entitiesState[sensor.entity_id].state) };
}

const INACTIVE_STATES = new Set(['off', 'closed', 'unavailable', 'unknown', 'idle', 'standby', 'locked', 'not_home', 'disarmed']);

/**
 * Determine if a Home Assistant entity state object represents an active state.
 * Handles covers ('closed'), climate ('idle'/'off'), unavailable and unknown states.
 * @param {object|null|undefined} stateObj
 * @returns {boolean}
 */
export function isEntityActive(stateObj) {
  if (!stateObj || typeof stateObj.state !== 'string') return false;
  return !INACTIVE_STATES.has(stateObj.state.toLowerCase());
}

// ─── Heatmap ────────────────────────────────────────────────────────────────

/** Mix ratio constants for heatmap gradient (center vs exterior influence) */
const HEATMAP_MIX_CENTER_WEIGHT = 0.7;
const HEATMAP_MIX_EXTERIOR_WEIGHT = 0.3;

/**
 * Calculate the center and edge colors for a room heatmap gradient.
 *
 * The edge color is a weighted mix of room value (70%) and exterior value (30%).
 * If no exterior value is available, the edge color equals the center color.
 *
 * @param {number} roomVal - Numeric sensor value inside the room
 * @param {number|null|undefined} extVal - Exterior sensor value (NaN/null = unavailable)
 * @param {string} [sensorType='temperature'] - Sensor type for color mapping
 * @returns {{ centerColor: string, edgeColor: string }}
 */
export function calculateHeatmapGradientColors(roomVal, extVal, sensorType) {
  const type = sensorType || 'temperature';
  const centerColor = getHeatmapColor(type, roomVal, undefined, undefined);

  const hasExtVal = extVal != null && !isNaN(extVal);
  const mixVal = hasExtVal
    ? (roomVal * HEATMAP_MIX_CENTER_WEIGHT) + (extVal * HEATMAP_MIX_EXTERIOR_WEIGHT)
    : roomVal;
  const edgeColor = getHeatmapColor(type, mixVal, undefined, undefined);

  return { centerColor, edgeColor };
}

// ─── Door State ─────────────────────────────────────────────────────────────

/**
 * Determine if a door is currently open based on its linked entity states.
 *
 * A door is considered open if any of its entities has state 'on' or 'open'.
 *
 * @param {object} door - Door config object
 * @param {object} entitiesState - HA entity states keyed by entity_id
 * @returns {boolean}
 */
export function isDoorOpen(door, entitiesState) {
  const doorEntities = getItemEntities(door);
  if (!entitiesState || !doorEntities.length) return false;
  return doorEntities.some(eid => {
    const s = entitiesState[eid]?.state;
    return s === 'on' || s === 'open';
  });
}

// ─── Camera FOV ─────────────────────────────────────────────────────────────

/**
 * Resolve camera FOV parameters from entity config and defaults.
 *
 * @param {object} entity - Resolved entity config (with defaults applied)
 * @returns {{ fov: number, range: number, fovRad: number }}
 */
export function resolveCameraFOV(entity) {
  const fov = entity.fov ?? DIMENSIONS.ENTITIES_3D?.CAMERA_FOV_DEFAULT ?? 90;
  const range = entity.fov_range ?? DIMENSIONS.ENTITIES_3D?.CAMERA_FOV_RANGE ?? 300;
  const fovRad = (fov / 2) * Math.PI / 180;
  return { fov, range, fovRad };
}
