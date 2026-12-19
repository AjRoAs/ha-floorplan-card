import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { FloorplanCard } from '../main.js';
import { isEntityActive, findExteriorSensorValue } from '../utils/floorplanLogic.js';
import { getHeatmapColor } from '../utils/luts.js';
import { sceneToGltf } from '../../scripts/lib/gltf-writer.mjs';
import { areSegmentsColinear, recalculateOpenWalls, polygonAreaM2 } from '../../editor/utils/geometry.js';
import { configToYaml } from '../../editor/utils/yaml-serializer.js';
import { yamlToConfig } from '../../editor/utils/yaml-parser.js';
import { importDXF } from '../../editor/importers/dxf-importer.js';
import { importSVG } from '../../editor/importers/svg-importer.js';
import { AESTHETIC_TYPES } from '../constants.js';
import { en } from '../i18n/en.js';
import { es } from '../i18n/es.js';
import { furnitureSpriteHtml, entityIconHtml, entitySpriteHtml, ENTITY_ICON_PATHS } from '../../editor/utils/icons.js';
import { EditorStore } from '../../editor/state/editor-store.js';
import { EDITOR_TEMPLATES, getTemplateConfig } from '../../editor/utils/templates.js';
import { icons } from '../assets/icons/index.js';
import { FloorplanViewPixel } from '../components/floorplan-view-pixel.js';

describe('Home Assistant modern Lovelace API', () => {
  it('implements getGridOptions for Sections layout (HA 2024.8+/2026)', () => {
    const card = new FloorplanCard();
    const opts = card.getGridOptions();
    expect(opts.columns).toBeGreaterThanOrEqual(6);
    expect(opts.rows).toBeGreaterThanOrEqual(4);
    expect(opts.min_columns).toBeGreaterThan(0);
    expect(opts.min_rows).toBeGreaterThan(0);
  });

  it('registers documentationURL and preview in window.customCards', () => {
    const entry = window.customCards?.find((c) => c.type === 'floorplan-card');
    expect(entry).toBeDefined();
    expect(entry.preview).toBe(true);
    expect(entry.documentationURL).toContain('CONFIG_FORMAT.md');
  });

  it('getStubConfig is accepted by setConfig and draws one room', () => {
    const card = new FloorplanCard();
    const stub = FloorplanCard.getStubConfig({});
    expect(() => card.setConfig({ type: 'custom:floorplan-card', ...stub })).not.toThrow();
    expect(stub.floorplan.rooms).toHaveLength(1);
  });

  it('getConfigElement lazily returns the visual editor element', async () => {
    const el = await FloorplanCard.getConfigElement();
    expect(el.tagName.toLowerCase()).toBe('floorplan-card-editor');
    expect(typeof el.setConfig).toBe('function');
  });

  it('default_view picks the initial view only (3D when absent)', () => {
    const base = { floorplan: { rooms: [] } };
    const card = new FloorplanCard();
    card.setConfig(base);
    expect(card._viewMode).toBe('3D');
    card.setConfig({ ...base, default_view: '2d' });
    expect(card._viewMode).toBe('2D');
    card._viewMode = '3D';
    card.setConfig({ ...base, default_view: '2d', title: 'x' });
    expect(card._viewMode).toBe('3D');
  });
});

describe('Audit regression fixes', () => {
  it('isEntityActive handles closed covers and unknown/unavailable states', () => {
    expect(isEntityActive({ state: 'on' })).toBe(true);
    expect(isEntityActive({ state: 'open' })).toBe(true);
    expect(isEntityActive({ state: 'heat' })).toBe(true);
    expect(isEntityActive({ state: 'off' })).toBe(false);
    expect(isEntityActive({ state: 'closed' })).toBe(false);
    expect(isEntityActive({ state: 'unavailable' })).toBe(false);
    expect(isEntityActive({ state: 'unknown' })).toBe(false);
    expect(isEntityActive(null)).toBe(false);
  });

  it('findExteriorSensorValue respects requested sensorType', () => {
    const entities = [
      { entity_id: 'sensor.temp_exterior', type: 'sensor' },
      { entity_id: 'sensor.humidity_exterior', type: 'sensor' },
    ];
    const states = {
      'sensor.temp_exterior': { state: '15', attributes: { device_class: 'temperature' } },
      'sensor.humidity_exterior': { state: '72', attributes: { device_class: 'humidity' } },
    };
    expect(findExteriorSensorValue(entities, states, 'temperature').value).toBe(15);
    expect(findExteriorSensorValue(entities, states, 'humidity').value).toBe(72);
    expect(findExteriorSensorValue(entities, states, 'co2').sensor).toBeNull();
  });

  it('getHeatmapColor generic fallback works with min/max without TypeError', () => {
    const color = getHeatmapColor('unknown_metric', 50, 0, 100);
    expect(color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('gltf-writer produces valid accessor indices for multi-mesh groups and preserves emissive', () => {
    const grp = new THREE.Group();
    const m1 = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff })
    );
    const m2 = new THREE.Mesh(
      new THREE.CylinderGeometry(4, 4, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x00ff00, emissive: 0x00ff00 })
    );
    grp.add(m1, m2);

    const gltf = sceneToGltf(grp);
    expect(gltf.meshes).toHaveLength(2);
    for (const mesh of gltf.meshes) {
      const prim = mesh.primitives[0];
      const posAcc = gltf.accessors[prim.attributes.POSITION];
      const normAcc = gltf.accessors[prim.attributes.NORMAL];
      const idxAcc = gltf.accessors[prim.indices];
      expect(posAcc.type).toBe('VEC3');
      expect(normAcc.type).toBe('VEC3');
      expect(normAcc.count).toBe(posAcc.count);
      expect(idxAcc.type).toBe('SCALAR');
    }
    expect(gltf.materials[1].emissiveFactor).toEqual([0, 1, 0]);
  });

  it('YAML roundtrip preserves window y: 0 and does not exponentially double-scale', () => {
    const cfg = {
      title: 'Test',
      north_offset: 0,
      scale_factor: 2,
      rooms: [{ id: 'r1', name: 'R1', color: '#eee', points: [[0, 0], [100, 0], [100, 100], [0, 100]], open_walls: [] }],
      doors: [],
      windows: [{ x: 50, z: 0, w: 60, h: 100, y: 0, rot: 0, window_type: 'standard', entities: [] }],
      entities: [],
      aesthetics: [],
    };
    const yaml1 = configToYaml(cfg);
    const { config: parsed1 } = yamlToConfig(yaml1);
    expect(parsed1.windows[0].y).toBe(0);
    expect(parsed1.rooms[0].points[1]).toEqual([200, 0]);
    expect(parsed1.scale_factor).toBe(1);

    // Second roundtrip must be idempotent (no sf^2 explosion)
    const yaml2 = configToYaml(parsed1);
    const { config: parsed2 } = yamlToConfig(yaml2);
    expect(parsed2.rooms[0].points[1]).toEqual([200, 0]);
    expect(parsed2.windows[0].y).toBe(0);
  });

  it('geometry helpers fix areSegmentsColinear, recalculateOpenWalls and polygonAreaM2', () => {
    expect(areSegmentsColinear([0, 0], [100, 0], [100, 0], [200, 0])).toBe(true);
    expect(areSegmentsColinear([0, 0], [100, 0], [100, 0], [100, 100])).toBe(false);
    expect(recalculateOpenWalls([0, 2], 'insert', 1)).toEqual([0, 1, 3]);
    expect(recalculateOpenWalls([0, 2], 'delete', 1)).toEqual([0, 1]);
    expect(polygonAreaM2([[0, 0], [400, 0], [400, 300], [0, 300]])).toBeCloseTo(12, 2);
  });

  it('DXF importer converts meters ($INSUNITS=6) as 100cm/m', () => {
    const dxf = `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n6\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n8\nROOM\n70\n1\n90\n4\n10\n0\n20\n0\n10\n4\n20\n0\n10\n4\n20\n3\n10\n0\n20\n3\n0\nENDSEC\n0\nEOF\n`;
    const { rooms } = importDXF(dxf);
    expect(rooms[0].points).toEqual([[0, 0], [400, 0], [400, 300], [0, 300]]);
  });

  it('SVG importer parses comma-separated path coordinates without NaN', () => {
    const svgText = `<svg viewBox="0 0 400 300"><path id="living" d="M 0,0 L 400,0 L 400,300 L 0,300 Z"/></svg>`;
    const { rooms, errors } = importSVG(svgText);
    expect(errors).toEqual([]);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
  });

  it('all AESTHETIC_TYPES have i18n keys (en/es) and SVG sprites', () => {
    expect(AESTHETIC_TYPES.length).toBeGreaterThanOrEqual(40);
    for (const item of AESTHETIC_TYPES) {
      expect(en[`aesthetic.type.${item.id}`]).toBeTruthy();
      expect(es[`aesthetic.type.${item.id}`]).toBeTruthy();
      const svgStr = furnitureSpriteHtml(item.id, item.color, 32);
      expect(svgStr).toContain('<svg');
      expect(svgStr).toContain('</svg>');
    }
    for (const key of Object.keys(ENTITY_ICON_PATHS)) {
      expect(entityIconHtml(key, 16)).toContain('<path');
      expect(entitySpriteHtml(key, 32)).toContain('<svg');
    }
  });

  it('YAML roundtrip preserves linked entity_id on decorative elements (aesthetics)', () => {
    const cfg = {
      title: 'Linked',
      north_offset: 0,
      scale_factor: 1,
      rooms: [{ id: 'living', name: 'Living', color: '#eee', points: [[0, 0], [400, 0], [400, 300], [0, 300]], open_walls: [] }],
      doors: [],
      windows: [],
      entities: [],
      aesthetics: [{ id: 'tv_1', type: 'tv', name: 'TV', room: 'living', x: 50, z: 30, w: 150, d: 45, rot: 0, color: '#475569', entity_id: 'media_player.living_tv' }],
    };
    const yml = configToYaml(cfg);
    const { config: parsed } = yamlToConfig(yml);
    expect(parsed.aesthetics).toHaveLength(1);
    expect(parsed.aesthetics[0].entity_id).toBe('media_player.living_tv');
  });

  it('EditorStore manages pendingPreset cleanly on tool switches', () => {
    const s = new EditorStore();
    s.setActivePreset('aesthetic', 'sofa');
    expect(s.getState().ui.activeTool).toBe('aesthetic');
    expect(s.getState().ui.pendingPreset).toEqual({ kind: 'aesthetic', type: 'sofa' });

    s.setActiveTool('select');
    expect(s.getState().ui.activeTool).toBe('select');
    expect(s.getState().ui.pendingPreset).toBeNull();
  });

  it('all 2D entity SVG icons define explicit width="24" height="24" and unified stroke style with _off variants', () => {
    const customKeys = [
      'tv', 'tv_wall', 'speaker', 'speaker_ceiling', 'media',
      'fan', 'fan_ceiling', 'fan_pedestal', 'vacuum', 'vacuum_dock',
      'ac', 'ac_portable', 'motion', 'door_sensor', 'auto_door',
      'wifi', 'pc', 'tablet', 'person', 'garage', 'gate',
      'projector', 'plug', 'switch', 'lock', 'sensor',
      'light_spot', 'light_strip', 'light_tube', 'light_lamp',
    ];
    for (const key of customKeys) {
      const tpl = icons[key];
      const raw = tpl?.strings?.join('') || '';
      expect(raw).toContain('width="24"');
      expect(raw).toContain('height="24"');
      expect(raw).toContain('fill="none"');
      expect(raw).toContain('stroke="currentColor"');
      expect(icons[`${key}_off`]).toBeDefined();
    }
  });

  it('EditorStore supports nudgeSelection, rotateSelection, alignMultiSelection and templates', () => {
    const s = new EditorStore();
    const demo = getTemplateConfig('demo_house');
    expect(demo.rooms.length).toBeGreaterThan(0);
    expect(EDITOR_TEMPLATES.length).toBeGreaterThanOrEqual(3);

    s.setConfig({
      rooms: [{ id: 'r1', name: 'R1', color: '#eee', points: [[0, 0], [400, 0], [400, 400], [0, 400]], open_walls: [] }],
      doors: [],
      windows: [],
      entities: [
        { entity_id: 'light.a', room: 'r1', type: 'light', x: 50, z: 60, rot: 0 },
        { entity_id: 'light.b', room: 'r1', type: 'light', x: 200, z: 180, rot: 0 },
      ],
      aesthetics: [],
    });

    s.setUI({ selection: { type: 'entity', id: 'light.a', index: 0 }, multiSelection: [] });
    s.nudgeSelection(10, -20);
    expect(s.getState().config.entities[0].x).toBe(60);
    expect(s.getState().config.entities[0].z).toBe(40);

    s.rotateSelection(-90);
    expect(s.getState().config.entities[0].rot).toBe(270);

    s.setUI({
      multiSelection: [
        { type: 'entity', id: 'light.a', index: 0 },
        { type: 'entity', id: 'light.b', index: 1 },
      ],
    });
    s.alignMultiSelection('left');
    expect(s.getState().config.entities[1].x).toBe(60);
  });

  it('FloorplanViewPixel projects and unprojects floor coordinates across all 4 rotations', () => {
    expect(customElements.get('floorplan-view-pixel')).toBe(FloorplanViewPixel);
    const el = new FloorplanViewPixel();
    el.config = {
      rooms: [{ id: 'r1', name: 'Living', color: '#eee', points: [[0, 0], [400, 0], [400, 300], [0, 300]] }],
      doors: [],
      windows: [],
      entities: [],
      aesthetics: [],
    };
    el._bounds = el._computeBounds();
    const proj = { scale: 0.4, originX: 160, originY: 110, pw: 320, ph: 220 };
    for (let step = 0; step < 4; step++) {
      el._rotStep = step;
      const p = el._project(280, 210, 0, proj);
      const back = el._unprojectFloor(p.x, p.y, proj);
      expect(back.wx).toBeCloseTo(280, -1);
      expect(back.wz).toBeCloseTo(210, -1);
    }
  });
});
