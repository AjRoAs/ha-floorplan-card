/**
 * Generate mock Home Assistant states from editor config entities.
 * Produces realistic state objects for lights, sensors, cameras, switches, etc.
 */
import { t } from '../../src/i18n/index.js';

function _sensorDefaults() {
  return {
    temperature: { state: '22.5', unit: '°C', friendly: t('common.sensor.temperature') },
    humidity: { state: '55', unit: '%', friendly: t('common.sensor.humidity') },
    motion: { state: 'off', unit: '', friendly: t('common.sensor.motion') },
    occupancy: { state: 'off', unit: '', friendly: t('common.sensor.occupancy') },
  };
}

function inferSensorType(entityId) {
  if (entityId.includes('temp')) return 'temperature';
  if (entityId.includes('humid')) return 'humidity';
  if (entityId.includes('motion')) return 'motion';
  if (entityId.includes('occupancy')) return 'occupancy';
  return 'temperature';
}

/**
 * Build a mock hass object from a config.
 * @param {Object} config - Editor config with rooms, entities, doors, windows
 * @param {Object} overrides - Entity state overrides { entity_id: state_value }
 * @returns {Object} Mock hass-like object with states and callService
 */
export function buildMockHass(config, overrides = {}) {
  const states = {};

  const allEntities = [
    ...(config.entities || []),
    ...(config.floors || []).flatMap(f => f.entities || []),
  ];
  const allDoors = [
    ...(config.doors || []),
    ...(config.floors || []).flatMap(f => f.doors || []),
  ];
  const allWindows = [
    ...(config.windows || []),
    ...(config.floors || []).flatMap(f => f.windows || []),
  ];

  for (const ent of allEntities) {
    const id = ent.entity_id;
    if (!id) continue;
    const domain = id.split('.')[0];
    const name = ent.name_override || id.split('.').pop().replace(/_/g, ' ');
    const override = overrides[id];

    if (domain === 'light') {
      states[id] = {
        state: override !== undefined ? override : 'on',
        attributes: {
          friendly_name: name,
          brightness: 255,
          rgb_color: [255, 210, 120],
          supported_features: 1,
        },
      };
    } else if (domain === 'sensor') {
      const sType = inferSensorType(id);
      const def = _sensorDefaults()[sType];
      states[id] = {
        state: override !== undefined ? String(override) : def.state,
        attributes: {
          friendly_name: name,
          unit_of_measurement: def.unit,
          device_class: sType,
        },
      };
    } else if (domain === 'binary_sensor') {
      states[id] = {
        state: override !== undefined ? override : 'off',
        attributes: { friendly_name: name, device_class: 'door' },
      };
    } else if (domain === 'camera') {
      states[id] = {
        state: override !== undefined ? override : 'idle',
        attributes: { friendly_name: name, entity_picture: '' },
      };
    } else if (domain === 'switch' || domain === 'input_boolean' || domain === 'fan') {
      states[id] = {
        state: override !== undefined ? override : 'off',
        attributes: { friendly_name: name },
      };
    } else if (domain === 'cover') {
      states[id] = {
        state: override !== undefined ? override : 'closed',
        attributes: { friendly_name: name, current_position: 0 },
      };
    } else {
      states[id] = {
        state: override !== undefined ? String(override) : 'unknown',
        attributes: { friendly_name: name },
      };
    }
  }

  // Door/window binary_sensors
  for (const item of [...allDoors, ...allWindows]) {
    for (const eid of (item.entities || [])) {
      if (states[eid]) continue;
      const name = eid.split('.').pop().replace(/_/g, ' ');
      states[eid] = {
        state: overrides[eid] !== undefined ? overrides[eid] : 'off',
        attributes: { friendly_name: name, device_class: 'door' },
      };
    }
  }

  // Sun entity for lighting
  states['sun.sun'] = {
    state: 'above_horizon',
    attributes: { elevation: 45, azimuth: 180 },
  };

  return {
    states,
    callService: (domain, service, data) => {
      console.log(`[MockHASS] ${domain}.${service}`, data);
    },
    themes: { darkMode: true },
  };
}

/**
 * Get all toggleable entity IDs from a config.
 */
export function getToggleableEntities(config) {
  const allEntities = [
    ...(config.entities || []),
    ...(config.floors || []).flatMap(f => f.entities || []),
  ];
  const toggleDomains = ['light', 'switch', 'cover', 'fan', 'input_boolean'];
  return allEntities
    .filter(e => e.entity_id && toggleDomains.includes(e.entity_id.split('.')[0]))
    .map(e => ({ entity_id: e.entity_id, type: e.type, room: e.room }));
}

/**
 * Get all sensor entity IDs from a config.
 */
export function getSensorEntities(config) {
  const allEntities = [
    ...(config.entities || []),
    ...(config.floors || []).flatMap(f => f.entities || []),
  ];
  return allEntities
    .filter(e => e.entity_id && e.entity_id.startsWith('sensor.'))
    .map(e => ({ entity_id: e.entity_id, type: e.type, room: e.room }));
}
