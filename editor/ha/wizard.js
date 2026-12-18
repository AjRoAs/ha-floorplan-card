/**
 * Auto-populate helpers for the embedded editor: pure functions over editor config + HA lists.
 */
import { distributePointsInPolygon, interiorCenter, distanceToEdges } from '../../src/utils/polygon.js';
import { getRoomMinBounds } from '../../src/utils/floorplanLogic.js';

const norm = (s) => String(s ?? '')
  .normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Suggest an area for every room that has none, matching room name/id to area name/id.
 * Each area is assigned at most once.
 * @returns {Object<string,string>} roomId -> area_id
 */
export function matchRoomsToAreas(rooms, areas) {
  const used = new Set(rooms.map((r) => r.area_id).filter(Boolean));
  const result = {};
  for (const room of rooms) {
    if (room.area_id) continue;
    const keys = [norm(room.name), norm(room.id)].filter(Boolean);
    const area = areas.find((a) => !used.has(a.area_id)
      && keys.some((k) => k === norm(a.name) || k === norm(a.area_id)));
    if (area) {
      result[room.id] = area.area_id;
      used.add(area.area_id);
    }
  }
  return result;
}

/**
 * Build entity entries for HA candidates not yet on the plan, spread inside the room so they
 * keep away from each other and from entities already placed there.
 * @param {Object} room - editor room ({ id, points, center? })
 * @param {Object[]} roomEntities - entities already in this room (room-relative x/z)
 * @param {Array<{entity_id, type}>} candidates
 * @param {Set<string>} existingIds - entity_ids already present anywhere in the config
 * @returns {Object[]} new entities (room-relative x/z)
 */
export function placeAreaEntities(room, roomEntities, candidates, existingIds) {
  const fresh = candidates.filter((c) => !existingIds.has(c.entity_id));
  if (!fresh.length || room.points?.length < 3) return [];
  const { minX, minZ } = getRoomMinBounds(room);
  const occupied = roomEntities
    .filter((e) => typeof e.x === 'number' && typeof e.z === 'number')
    .map((e) => ({ x: minX + e.x, z: minZ + e.z }));
  const seed = room.center ?? interiorCenter(room.points);
  const spots = distributePointsInPolygon(room.points, fresh.length, seed, occupied);
  return fresh.map((c, i) => ({
    entity_id: c.entity_id,
    room: room.id,
    type: c.type,
    x: Math.round(spots[i].x - minX),
    z: Math.round(spots[i].z - minZ),
  }));
}

/** Rooms with a wall within `maxDistance` cm of a point (the rooms a door/window connects). */
export function roomsAtPoint(rooms, x, z, maxDistance = 30) {
  return rooms.filter((r) => r.points?.length >= 3 && distanceToEdges(x, z, r.points) <= maxDistance);
}
