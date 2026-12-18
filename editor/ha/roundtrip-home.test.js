/**
 * Saving from the Lovelace editor without edits must not change what the card renders.
 * Fixture: floorplan-home.yaml (repo example, NOT the user's real card.json).
 */
import { describe, it, expect, vi } from 'vitest';
import * as yaml from 'js-yaml';
import homeYaml from '../../floorplan-home.yaml?raw';
import { parseCardConfig } from '../utils/yaml-parser.js';
import { normalizeCardConfig, resolveConfig } from '../../src/utils/configResolver.js';
import { resolveEntityWorldPosition } from '../../src/utils/floorplanLogic.js';

vi.mock('../editor-app.js', () => ({}));
const { buildCardConfig } = await import('./floorplan-card-editor.js');

const strip = (o) => JSON.parse(JSON.stringify(o));

function render(cardConfig) {
  const resolved = resolveConfig(normalizeCardConfig(cardConfig).config);
  return resolved.floors.map((floor) => {
    const roomMap = new Map(floor.rooms.map((r) => [r.id, r]));
    return {
      elevation: floor.elevation,
      height: floor.height,
      rooms: strip(floor.rooms),
      doors: strip(floor.doors),
      windows: strip(floor.windows),
      aesthetics: strip(floor.aesthetics || []),
      entities: floor.entities.map((e) => {
        const p = resolveEntityWorldPosition(e, roomMap);
        return {
          ...strip(p.resolvedEnt), x: Math.round(p.x), z: Math.round(p.z), valid: p.valid,
        };
      }),
    };
  });
}

function saveUnedited(original) {
  const { config, errors } = parseCardConfig(structuredClone(original));
  expect(config).not.toBeNull();
  return { saved: buildCardConfig(original, config), errors };
}

describe('editor save round trip', () => {
  it('floorplan-home.yaml renders identically after an unedited save', () => {
    const original = yaml.load(homeYaml);
    const { saved } = saveUnedited(original);
    expect(render(saved)).toEqual(render(original));
  });

  it('keeps a single explicit floor wrapper (name, elevation, height)', () => {
    const original = {
      type: 'custom:floorplan-card',
      floorplan: { floors: [{ id: 0, name: 'Attic', elevation: 600, height: 240,
        rooms: [{ id: 'a', name: 'A', points: [[0, 0], [300, 0], [300, 300], [0, 300]] }] }] },
      entities: [{ entity_id: 'light.a', room: 'a' }],
    };
    const { saved } = saveUnedited(original);
    expect(saved.floorplan.floors).toHaveLength(1);
    expect(saved.floorplan.floors[0]).toMatchObject({ name: 'Attic', elevation: 600, height: 240 });
    expect(render(saved)).toEqual(render(original));
  });

  it('does not invent defaults: no colour, type or coordinates for room-less entities', () => {
    const original = {
      type: 'custom:floorplan-card',
      floorplan: { rooms: [{ id: 'a', points: [[0, 0], [300, 0], [300, 300], [0, 300]] }] },
      entities: [{ entity_id: 'sensor.loose' }],
    };
    const { saved } = saveUnedited(original);
    expect(saved.floorplan.rooms[0]).not.toHaveProperty('color');
    expect(saved.entities[0]).not.toHaveProperty('type');
    expect(saved.entities[0].x).toBeUndefined();
    expect(render(saved)).toEqual(render(original));
  });

  it('writes, changes and clears default_view', () => {
    const original = { type: 'custom:floorplan-card', default_view: '2d', floorplan: { rooms: [] } };
    const { config } = parseCardConfig(structuredClone(original));
    expect(buildCardConfig(original, config).default_view).toBe('2d');
    expect(buildCardConfig(original, { ...config, default_view: 'pixel' }).default_view).toBe('pixel');
    expect(buildCardConfig(original, { ...config, default_view: undefined })).not.toHaveProperty('default_view');
  });
});
