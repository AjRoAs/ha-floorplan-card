import { describe, it, expect } from 'vitest';
import {
  FILTER_TYPES,
  getEntityFilterType,
  passesDeviceFilter,
  isHeatmapRelevant
} from './filterUtils.js';

describe('filterUtils', () => {
  describe('FILTER_TYPES', () => {
    it('exports all expected filter types', () => {
      expect(FILTER_TYPES).toEqual(['light', 'media', 'cover', 'climate', 'sensor', 'switch', 'camera', 'other']);
    });
  });

  describe('getEntityFilterType', () => {
    it('returns "light" for type="light"', () => {
      const entity = { entity_id: 'something.test', type: 'light' };
      expect(getEntityFilterType(entity)).toBe('light');
    });

    it('returns "light" for entity_id starting with "light."', () => {
      const entity = { entity_id: 'light.living_room' };
      expect(getEntityFilterType(entity)).toBe('light');
    });

    it('returns "cover" for type="cover"', () => {
      const entity = { entity_id: 'test.test', type: 'cover' };
      expect(getEntityFilterType(entity)).toBe('cover');
    });

    it('returns "cover" for entity_id starting with "cover."', () => {
      const entity = { entity_id: 'cover.blind' };
      expect(getEntityFilterType(entity)).toBe('cover');
    });

    it('returns "sensor" for type="sensor"', () => {
      const entity = { entity_id: 'test.test', type: 'sensor' };
      expect(getEntityFilterType(entity)).toBe('sensor');
    });

    it('returns "sensor" for entity_id starting with "sensor."', () => {
      const entity = { entity_id: 'sensor.temperature' };
      expect(getEntityFilterType(entity)).toBe('sensor');
    });

    it('returns "switch" for type="switch"', () => {
      const entity = { entity_id: 'test.test', type: 'switch' };
      expect(getEntityFilterType(entity)).toBe('switch');
    });

    it('returns "switch" for entity_id starting with "switch."', () => {
      const entity = { entity_id: 'switch.plug' };
      expect(getEntityFilterType(entity)).toBe('switch');
    });

    it('returns "camera" for type="camera"', () => {
      const entity = { entity_id: 'test.test', type: 'camera' };
      expect(getEntityFilterType(entity)).toBe('camera');
    });

    it('returns "camera" for entity_id starting with "camera."', () => {
      const entity = { entity_id: 'camera.front_door' };
      expect(getEntityFilterType(entity)).toBe('camera');
    });

    it('prefers entity_id prefix over type', () => {
      // The implementation checks entity_id prefix first
      const entity = { entity_id: 'light.test', type: 'sensor' };
      expect(getEntityFilterType(entity)).toBe('light');
    });

    it('returns "other" for unknown type', () => {
      const entity = { entity_id: 'unknown.device', type: 'unknown' };
      expect(getEntityFilterType(entity)).toBe('other');
    });

    it('returns "other" for entity with no type and no known prefix', () => {
      const entity = { entity_id: 'unknown.device' };
      expect(getEntityFilterType(entity)).toBe('other');
    });

    it('returns "other" for null entity', () => {
      expect(getEntityFilterType(null)).toBe('other');
    });

    it('returns "other" for undefined entity', () => {
      expect(getEntityFilterType(undefined)).toBe('other');
    });

    it('handles case-insensitive entity_id matching', () => {
      const entity = { entity_id: 'LIGHT.LIVING' };
      expect(getEntityFilterType(entity)).toBe('light');
    });
  });

  describe('passesDeviceFilter', () => {
    it('returns true when deviceFilters is null', () => {
      const entity = { entity_id: 'light.test', type: 'light' };
      expect(passesDeviceFilter(entity, null)).toBe(true);
    });

    it('returns true when deviceFilters is undefined', () => {
      const entity = { entity_id: 'light.test', type: 'light' };
      expect(passesDeviceFilter(entity, undefined)).toBe(true);
    });

    it('returns true when filter type is not explicitly false', () => {
      const entity = { entity_id: 'light.test', type: 'light' };
      const filters = { light: true, sensor: false };
      expect(passesDeviceFilter(entity, filters)).toBe(true);
    });

    it('returns true when filter type is missing (implicit true)', () => {
      const entity = { entity_id: 'light.test', type: 'light' };
      const filters = { sensor: false };
      expect(passesDeviceFilter(entity, filters)).toBe(true);
    });

    it('returns false when filter type is explicitly false', () => {
      const entity = { entity_id: 'light.test', type: 'light' };
      const filters = { light: false };
      expect(passesDeviceFilter(entity, filters)).toBe(false);
    });

    it('filters multiple types correctly', () => {
      const filters = { light: false, sensor: false, switch: true };
      expect(passesDeviceFilter({ type: 'light' }, filters)).toBe(false);
      expect(passesDeviceFilter({ type: 'sensor' }, filters)).toBe(false);
      expect(passesDeviceFilter({ type: 'switch' }, filters)).toBe(true);
      expect(passesDeviceFilter({ type: 'camera' }, filters)).toBe(true); // implicit true
    });
  });

  describe('isHeatmapRelevant', () => {
    describe('basic filtering', () => {
      it('returns false for non-sensor entities', () => {
        const entity = { entity_id: 'light.test', type: 'light' };
        const state = { 'light.test': { state: '100' } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(false);
      });

      it('returns false when entity state is missing', () => {
        const entity = { entity_id: 'sensor.temp', type: 'sensor' };
        const state = {};
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(false);
      });

      it('returns false when state is null', () => {
        const entity = { entity_id: 'sensor.temp', type: 'sensor' };
        const state = { 'sensor.temp': { state: null } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(false);
      });

      it('returns false when state is non-numeric', () => {
        const entity = { entity_id: 'sensor.temp', type: 'sensor' };
        const state = { 'sensor.temp': { state: 'unavailable' } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(false);
      });

      it('returns false when entitiesState is null', () => {
        const entity = { entity_id: 'sensor.temp', type: 'sensor' };
        expect(isHeatmapRelevant(entity, 'temperature', null)).toBe(false);
      });
    });

    describe('temperature sensors', () => {
      it('recognizes sensor with "temp" in entity_id', () => {
        const entity = { entity_id: 'sensor.living_temp', type: 'sensor' };
        const state = { 'sensor.living_temp': { state: '22.5', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(true);
      });

      it('recognizes sensor with "climate" in entity_id', () => {
        const entity = { entity_id: 'sensor.climate_data', type: 'sensor' };
        const state = { 'sensor.climate_data': { state: '21', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(true);
      });

      it('recognizes sensor with device_class="temperature"', () => {
        const entity = { entity_id: 'sensor.reading', type: 'sensor' };
        const state = {
          'sensor.reading': {
            state: '23',
            attributes: { device_class: 'temperature' }
          }
        };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(true);
      });

      it('is case-insensitive for entity_id matching', () => {
        const entity = { entity_id: 'sensor.TEMP_LIVING', type: 'sensor' };
        const state = { 'sensor.TEMP_LIVING': { state: '22', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(true);
      });
    });

    describe('humidity sensors', () => {
      it('recognizes sensor with "humid" in entity_id', () => {
        const entity = { entity_id: 'sensor.humidity_bath', type: 'sensor' };
        const state = { 'sensor.humidity_bath': { state: '65', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'humidity', state)).toBe(true);
      });

      it('recognizes sensor with device_class="humidity"', () => {
        const entity = { entity_id: 'sensor.reading', type: 'sensor' };
        const state = {
          'sensor.reading': {
            state: '70',
            attributes: { device_class: 'humidity' }
          }
        };
        expect(isHeatmapRelevant(entity, 'humidity', state)).toBe(true);
      });

      it('returns false for temperature sensor when filtering for humidity', () => {
        const entity = { entity_id: 'sensor.temp_living', type: 'sensor' };
        const state = { 'sensor.temp_living': { state: '22', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'humidity', state)).toBe(false);
      });
    });

    describe('air quality sensors', () => {
      it('recognizes sensor with "aqi" in entity_id', () => {
        const entity = { entity_id: 'sensor.aqi_outdoor', type: 'sensor' };
        const state = { 'sensor.aqi_outdoor': { state: '45', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'air_quality', state)).toBe(true);
      });

      it('recognizes sensor with "pm2" in entity_id', () => {
        const entity = { entity_id: 'sensor.pm25', type: 'sensor' };
        const state = { 'sensor.pm25': { state: '12', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'air_quality', state)).toBe(true);
      });

      it('recognizes sensor with "air" in entity_id', () => {
        const entity = { entity_id: 'sensor.air_quality', type: 'sensor' };
        const state = { 'sensor.air_quality': { state: '50', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'air_quality', state)).toBe(true);
      });

      it('recognizes sensor with device_class="pm25"', () => {
        const entity = { entity_id: 'sensor.particulate', type: 'sensor' };
        const state = {
          'sensor.particulate': {
            state: '8',
            attributes: { device_class: 'pm25' }
          }
        };
        expect(isHeatmapRelevant(entity, 'air_quality', state)).toBe(true);
      });
    });

    describe('CO2 sensors', () => {
      it('recognizes sensor with "co2" in entity_id', () => {
        const entity = { entity_id: 'sensor.co2_level', type: 'sensor' };
        const state = { 'sensor.co2_level': { state: '450', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'co2', state)).toBe(true);
      });

      it('recognizes sensor with device_class="carbon_dioxide"', () => {
        const entity = { entity_id: 'sensor.indoor_air', type: 'sensor' };
        const state = {
          'sensor.indoor_air': {
            state: '500',
            attributes: { device_class: 'carbon_dioxide' }
          }
        };
        expect(isHeatmapRelevant(entity, 'co2', state)).toBe(true);
      });
    });

    describe('default behavior', () => {
      it('defaults to temperature matching for unknown heatmapSensorType', () => {
        const entity = { entity_id: 'sensor.temp_outdoor', type: 'sensor' };
        const state = { 'sensor.temp_outdoor': { state: '15', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'unknown_type', state)).toBe(true);
      });

      it('returns false when sensor does not match any pattern', () => {
        const entity = { entity_id: 'sensor.battery', type: 'sensor' };
        const state = { 'sensor.battery': { state: '85', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'humidity', state)).toBe(false);
      });
    });

    describe('edge cases', () => {
      it('handles missing attributes object', () => {
        const entity = { entity_id: 'sensor.temp', type: 'sensor' };
        const state = { 'sensor.temp': { state: '22' } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(true);
      });

      it('handles numeric state values', () => {
        const entity = { entity_id: 'sensor.temp', type: 'sensor' };
        const state = { 'sensor.temp': { state: 22.5, attributes: {} } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(true);
      });

      it('handles string numeric state values', () => {
        const entity = { entity_id: 'sensor.temp', type: 'sensor' };
        const state = { 'sensor.temp': { state: '22.5', attributes: {} } };
        expect(isHeatmapRelevant(entity, 'temperature', state)).toBe(true);
      });
    });
  });
});
