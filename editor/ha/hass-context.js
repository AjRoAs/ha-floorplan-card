/**
 * Live Home Assistant context for the embedded (Lovelace) editor.
 * The standalone editor never sets hass, so every consumer must fall back to mock data.
 */

const target = new EventTarget();
let currentHass = null;

export function setHass(hass) {
  if (hass === currentHass) return;
  currentHass = hass || null;
  target.dispatchEvent(new Event('change'));
}

export function getHass() {
  return currentHass;
}

export function onHassChange(fn) {
  target.addEventListener('change', fn);
  return () => target.removeEventListener('change', fn);
}

const BINARY_SENSOR_TYPES = {
  motion: 'motion_sensor',
  occupancy: 'motion_sensor',
  presence: 'motion_sensor',
  door: 'door_sensor',
  window: 'door_sensor',
  opening: 'door_sensor',
  garage_door: 'door_sensor',
};

const COVER_TYPES = { garage: 'garage_door', gate: 'auto_gate' };
const MEDIA_TYPES = { tv: 'tv', speaker: 'speaker' };

const DOMAIN_TYPES = {
  light: 'light',
  camera: 'camera',
  climate: 'climate',
  switch: 'switch',
  fan: 'fan',
  lock: 'lock',
  vacuum: 'vacuum',
  alarm_control_panel: 'alarm',
  person: 'person',
  device_tracker: 'person',
  sensor: 'sensor',
};

/**
 * Map a HA entity to a floorplan entity type from its domain and device_class.
 * @param {string} entityId
 * @param {Object} [stateObj] - hass.states[entityId]
 * @returns {string|null} null when the domain has no floorplan representation
 */
export function inferEntityType(entityId, stateObj) {
  const domain = entityId.split('.')[0];
  const deviceClass = stateObj?.attributes?.device_class;
  if (domain === 'binary_sensor') return BINARY_SENSOR_TYPES[deviceClass] || 'sensor';
  if (domain === 'cover') return COVER_TYPES[deviceClass] || 'cover';
  if (domain === 'switch' && deviceClass === 'outlet') return 'plug';
  if (domain === 'media_player') return MEDIA_TYPES[deviceClass] || 'media';
  return DOMAIN_TYPES[domain] || null;
}

/** Area id of an entity: its own registry area, else its device's area. */
export function entityAreaId(hass, entityId) {
  const reg = hass?.entities?.[entityId];
  if (!reg) return null;
  return reg.area_id || hass.devices?.[reg.device_id]?.area_id || null;
}

/** Areas sorted by name: [{ area_id, name }] */
export function listAreas(hass) {
  return Object.values(hass?.areas || {})
    .map((a) => ({ area_id: a.area_id, name: a.name || a.area_id }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * All entities that map to a floorplan type, sorted by area name then friendly name.
 * @returns {Array<{entity_id, name, type, area_id, area_name}>}
 */
export function listEntities(hass) {
  if (!hass?.states) return [];
  const areaNames = Object.fromEntries(listAreas(hass).map((a) => [a.area_id, a.name]));
  const out = [];
  for (const [entityId, stateObj] of Object.entries(hass.states)) {
    const type = inferEntityType(entityId, stateObj);
    if (!type) continue;
    const areaId = entityAreaId(hass, entityId);
    out.push({
      entity_id: entityId,
      name: stateObj.attributes?.friendly_name || entityId,
      type,
      area_id: areaId,
      area_name: areaId ? areaNames[areaId] || areaId : '',
    });
  }
  // Entities without area sort last
  return out.sort((a, b) =>
    (a.area_name ? 0 : 1) - (b.area_name ? 0 : 1)
    || a.area_name.localeCompare(b.area_name)
    || a.name.localeCompare(b.name));
}

const AREA_POPULATE_TYPES = new Set(['light', 'camera', 'climate']);

/**
 * Entities worth auto-placing for an area: lights, cameras, climate and temperature sensors.
 */
export function areaPopulateCandidates(hass, areaId, entities = listEntities(hass)) {
  return entities.filter((e) => {
    if (e.area_id !== areaId) return false;
    if (AREA_POPULATE_TYPES.has(e.type)) return true;
    return e.entity_id.startsWith('sensor.')
      && hass.states[e.entity_id]?.attributes?.device_class === 'temperature';
  });
}

/**
 * Entities to link to a door/window: covers and door/window binary_sensors from the given areas.
 * @param {'door'|'window'} kind
 */
export function openingCandidates(hass, areaIds, kind, entities = listEntities(hass)) {
  const wanted = kind === 'door' ? ['door', 'garage_door', 'opening'] : ['window', 'opening'];
  const areas = new Set(areaIds.filter(Boolean));
  return entities.filter((e) => {
    if (!areas.has(e.area_id)) return false;
    const domain = e.entity_id.split('.')[0];
    if (domain === 'cover') return true;
    return domain === 'binary_sensor'
      && wanted.includes(hass.states[e.entity_id]?.attributes?.device_class);
  });
}
