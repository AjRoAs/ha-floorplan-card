import { describe, it, expect } from 'vitest';
import {
  inferEntityType, listEntities, entityAreaId, areaPopulateCandidates, openingCandidates,
} from './hass-context.js';

const st = (device_class, friendly_name) => ({ state: 'on', attributes: { device_class, friendly_name } });

const hass = {
  states: {
    'light.kitchen': st(undefined, 'Kitchen light'),
    'sensor.kitchen_temp': st('temperature', 'Kitchen temp'),
    'sensor.kitchen_power': st('power', 'Kitchen power'),
    'binary_sensor.hall_motion': st('motion', 'Hall motion'),
    'binary_sensor.front_door': st('door', 'Front door'),
    'binary_sensor.kitchen_window': st('window', 'Kitchen window'),
    'cover.kitchen_blind': st('blind', 'Kitchen blind'),
    'camera.hall': st(undefined, 'Hall cam'),
    'climate.kitchen': st(undefined, 'Kitchen AC'),
    'automation.foo': st(undefined, 'Foo'),
    'light.orphan': st(undefined, 'Orphan'),
  },
  areas: { kitchen: { area_id: 'kitchen', name: 'Kitchen' }, hall: { area_id: 'hall', name: 'Hall' } },
  devices: { dev1: { id: 'dev1', area_id: 'kitchen' } },
  entities: {
    'light.kitchen': { entity_id: 'light.kitchen', area_id: 'kitchen' },
    'sensor.kitchen_temp': { entity_id: 'sensor.kitchen_temp', device_id: 'dev1' },
    'sensor.kitchen_power': { entity_id: 'sensor.kitchen_power', device_id: 'dev1' },
    'binary_sensor.hall_motion': { entity_id: 'binary_sensor.hall_motion', area_id: 'hall' },
    'binary_sensor.front_door': { entity_id: 'binary_sensor.front_door', area_id: 'hall' },
    'binary_sensor.kitchen_window': { entity_id: 'binary_sensor.kitchen_window', device_id: 'dev1' },
    'cover.kitchen_blind': { entity_id: 'cover.kitchen_blind', area_id: 'kitchen' },
    'camera.hall': { entity_id: 'camera.hall', area_id: 'hall' },
    'climate.kitchen': { entity_id: 'climate.kitchen', device_id: 'dev1', area_id: null },
  },
};

describe('inferEntityType', () => {
  it.each([
    ['light.a', undefined, 'light'],
    ['sensor.t', 'temperature', 'sensor'],
    ['camera.c', undefined, 'camera'],
    ['climate.c', undefined, 'climate'],
    ['cover.c', 'blind', 'cover'],
    ['cover.g', 'garage', 'garage_door'],
    ['binary_sensor.m', 'motion', 'motion_sensor'],
    ['binary_sensor.o', 'occupancy', 'motion_sensor'],
    ['binary_sensor.d', 'door', 'door_sensor'],
    ['binary_sensor.w', 'window', 'door_sensor'],
    ['binary_sensor.x', 'smoke', 'sensor'],
    ['media_player.tv', 'tv', 'tv'],
    ['automation.a', undefined, null],
  ])('%s (%s) -> %s', (id, dc, expected) => {
    expect(inferEntityType(id, st(dc))).toBe(expected);
  });
});

describe('area resolution', () => {
  it('uses the entity area, falling back to the device area', () => {
    expect(entityAreaId(hass, 'light.kitchen')).toBe('kitchen');
    expect(entityAreaId(hass, 'sensor.kitchen_temp')).toBe('kitchen');
    expect(entityAreaId(hass, 'climate.kitchen')).toBe('kitchen');
    expect(entityAreaId(hass, 'light.orphan')).toBeNull();
  });

  it('lists mappable entities grouped by area name, area-less last', () => {
    const list = listEntities(hass);
    expect(list.find((e) => e.entity_id === 'automation.foo')).toBeUndefined();
    expect(list.map((e) => e.area_name)).toEqual([
      'Hall', 'Hall', 'Hall',
      'Kitchen', 'Kitchen', 'Kitchen', 'Kitchen', 'Kitchen', 'Kitchen',
      '',
    ]);
    expect(list.at(-1).entity_id).toBe('light.orphan');
  });
});

describe('wizard candidates', () => {
  it('area populate picks lights, cameras, climate and temperature sensors only', () => {
    const ids = areaPopulateCandidates(hass, 'kitchen').map((e) => e.entity_id).sort();
    expect(ids).toEqual(['climate.kitchen', 'light.kitchen', 'sensor.kitchen_temp']);
  });

  it('opening candidates pick covers and matching binary_sensors from the given areas', () => {
    expect(openingCandidates(hass, ['kitchen'], 'window').map((e) => e.entity_id).sort())
      .toEqual(['binary_sensor.kitchen_window', 'cover.kitchen_blind']);
    expect(openingCandidates(hass, ['hall', null], 'door').map((e) => e.entity_id))
      .toEqual(['binary_sensor.front_door']);
  });
});
