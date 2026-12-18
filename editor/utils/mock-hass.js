/**
 * Generate mock Home Assistant states from editor config entities.
 * Produces realistic state objects for lights, sensors, cameras, climate, switches, covers, etc.
 */
import { t, getLang } from '../../src/i18n/index.js';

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

function _collectItems(config, key) {
  if (config.floors && config.floors.length > 1) {
    return config.floors.flatMap((f) => f[key] || []);
  }
  return config[key] || [];
}

/**
 * Build a mock hass object (compatible with modern HA 2025/2026 Lovelace API) from a config.
 */
export function buildMockHass(config, overrides = {}) {
  const states = {};

  const allEntities = _collectItems(config, 'entities');
  const allDoors = _collectItems(config, 'doors');
  const allWindows = _collectItems(config, 'windows');

  for (const ent of allEntities) {
    const id = ent.entity_id;
    if (!id) continue;
    const domain = id.split('.')[0];
    const name = ent.name_override || id.split('.').pop().replace(/_/g, ' ');
    const override = overrides[id];

    if (domain === 'light') {
      states[id] = {
        entity_id: id,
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
        entity_id: id,
        state: override !== undefined ? String(override) : def.state,
        attributes: {
          friendly_name: name,
          unit_of_measurement: def.unit,
          device_class: sType,
        },
      };
    } else if (domain === 'binary_sensor') {
      states[id] = {
        entity_id: id,
        state: override !== undefined ? override : 'off',
        attributes: { friendly_name: name, device_class: 'door' },
      };
    } else if (domain === 'camera') {
      states[id] = {
        entity_id: id,
        state: override !== undefined ? override : 'idle',
        attributes: { friendly_name: name, entity_picture: '' },
      };
    } else if (domain === 'climate') {
      states[id] = {
        entity_id: id,
        state: override !== undefined ? override : 'heat',
        attributes: {
          friendly_name: name,
          current_temperature: 22,
          temperature: 23,
          unit_of_measurement: '°C',
          hvac_modes: ['off', 'heat', 'cool', 'auto'],
        },
      };
    } else if (domain === 'switch' || domain === 'input_boolean' || domain === 'fan') {
      states[id] = {
        entity_id: id,
        state: override !== undefined ? override : 'off',
        attributes: { friendly_name: name },
      };
    } else if (domain === 'cover') {
      states[id] = {
        entity_id: id,
        state: override !== undefined ? override : 'closed',
        attributes: { friendly_name: name, current_position: 0 },
      };
    } else {
      states[id] = {
        entity_id: id,
        state: override !== undefined ? String(override) : 'unknown',
        attributes: { friendly_name: name },
      };
    }
  }

  for (const item of [...allDoors, ...allWindows]) {
    for (const eid of item.entities || []) {
      if (states[eid]) continue;
      const name = eid.split('.').pop().replace(/_/g, ' ');
      states[eid] = {
        entity_id: eid,
        state: overrides[eid] !== undefined ? overrides[eid] : 'off',
        attributes: { friendly_name: name, device_class: 'door' },
      };
    }
  }

  states['sun.sun'] = {
    entity_id: 'sun.sun',
    state: 'above_horizon',
    attributes: { elevation: 45, azimuth: 180 },
  };

  const lang = getLang();
  return {
    states,
    language: lang,
    locale: { language: lang },
    formatEntityState: (stateObj) => {
      if (!stateObj) return '';
      const unit = stateObj.attributes?.unit_of_measurement || '';
      return unit ? `${stateObj.state} ${unit}` : String(stateObj.state);
    },
    callService: (domain, service, data) => {
      console.log(`[MockHASS] ${domain}.${service}`, data);
    },
    themes: { darkMode: true },
  };
}

/**
 * Get all toggleable entity IDs from a config (deduplicated).
 */
export function getToggleableEntities(config) {
  const allEntities = _collectItems(config, 'entities');
  const toggleDomains = ['light', 'switch', 'cover', 'fan', 'input_boolean', 'climate'];
  const seen = new Set();
  return allEntities
    .filter((e) => {
      if (!e.entity_id || seen.has(e.entity_id)) return false;
      if (!toggleDomains.includes(e.entity_id.split('.')[0])) return false;
      seen.add(e.entity_id);
      return true;
    })
    .map((e) => ({ entity_id: e.entity_id, type: e.type, room: e.room }));
}

/**
 * Get all sensor entity IDs from a config (deduplicated).
 */
export function getSensorEntities(config) {
  const allEntities = _collectItems(config, 'entities');
  const seen = new Set();
  return allEntities
    .filter((e) => {
      if (!e.entity_id || seen.has(e.entity_id)) return false;
      if (!e.entity_id.startsWith('sensor.')) return false;
      seen.add(e.entity_id);
      return true;
    })
    .map((e) => ({ entity_id: e.entity_id, type: e.type, room: e.room }));
}
