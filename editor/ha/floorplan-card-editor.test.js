import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// The full editor shell pulls Konva/CodeMirror; the contract under test does not need it.
vi.mock('../editor-app.js', () => ({}));

const { FloorplanCardEditor, buildCardConfig } = await import('./floorplan-card-editor.js');
const { store } = await import('../state/editor-store.js');
const { getHass } = await import('./hass-context.js');

const SQUARE = [[0, 0], [400, 0], [400, 300], [0, 300]];

function haConfig() {
  return Object.freeze({
    type: 'custom:floorplan-card',
    title: 'Home',
    view_layout: { position: 'main' },
    floorplan: Object.freeze({
      default_view: '3d',
      rooms: Object.freeze([Object.freeze({
        id: 'living', name: 'Living', color: '#e2e8f0', points: SQUARE,
        area_id: 'living_room', custom_flag: true,
      })]),
    }),
    entities: Object.freeze([Object.freeze({ entity_id: 'light.lamp', room: 'living', type: 'light', x: 50, z: 60 })]),
  });
}

function mount() {
  const el = document.createElement('floorplan-card-editor');
  document.body.appendChild(el);
  return el;
}

describe('buildCardConfig', () => {
  it('keeps keys the editor does not model and nests root-level geometry', () => {
    const original = { type: 'custom:floorplan-card', grid_options: { columns: 6 }, rooms: [{ id: 'x' }],
      floorplan: { default_view: '3d' } };
    const editorConfig = { title: '', north_offset: 0, scale_factor: 1, floors: [],
      rooms: [{ id: 'r', name: 'R', color: '#fff', points: SQUARE, open_walls: [] }],
      doors: [], windows: [], entities: [], aesthetics: [] };
    const out = buildCardConfig(original, editorConfig);
    expect(out.grid_options).toEqual({ columns: 6 });
    expect(out).not.toHaveProperty('rooms');
    expect(out).not.toHaveProperty('title');
    expect(out.floorplan.default_view).toBe('3d');
    expect(out.floorplan.rooms[0].id).toBe('r');
    expect(out.entities).toEqual([]);
  });
});

describe('floorplan-card-editor contract', () => {
  let el;
  beforeEach(() => {
    vi.useFakeTimers();
    el = mount();
  });
  afterEach(() => {
    el.remove();
    vi.useRealTimers();
  });

  it('is registered and exposes setConfig/hass', () => {
    expect(customElements.get('floorplan-card-editor')).toBe(FloorplanCardEditor);
    const hass = { states: {} };
    el.hass = hass;
    expect(getHass()).toBe(hass);
  });

  it('loads a frozen config without emitting config-changed', () => {
    const spy = vi.fn();
    el.addEventListener('config-changed', spy);
    el.setConfig(haConfig());
    vi.runAllTimers();
    expect(spy).not.toHaveBeenCalled();
    expect(store.getState().config.rooms[0].area_id).toBe('living_room');
  });

  it('emits a bubbling, composed config-changed with the full config after an edit', () => {
    el.setConfig(haConfig());
    const events = [];
    document.addEventListener('config-changed', (e) => events.push(e), { once: true });

    const ents = store.getState().config.entities;
    store.setConfig({ entities: [{ ...ents[0], x: 120 }] });
    vi.runAllTimers();

    expect(events).toHaveLength(1);
    const [ev] = events;
    expect(ev.bubbles).toBe(true);
    expect(ev.composed).toBe(true);
    const cfg = ev.detail.config;
    expect(cfg.entities[0]).toMatchObject({ entity_id: 'light.lamp', x: 120, z: 60 });
    expect(cfg.view_layout).toEqual({ position: 'main' });
    expect(cfg.floorplan.default_view).toBe('3d');
    expect(cfg.floorplan.rooms[0]).toMatchObject({ area_id: 'living_room', custom_flag: true });
  });

  it('does not reload the store when HA echoes the emitted config back', () => {
    el.setConfig(haConfig());
    let emitted;
    el.addEventListener('config-changed', (e) => { emitted = e.detail.config; });
    store.setConfig({ title: 'Edited' });
    vi.runAllTimers();
    store.setUI({ selection: { type: 'room', id: 'living' } });

    el.setConfig(structuredClone(emitted));
    expect(store.getState().ui.selection).toEqual({ type: 'room', id: 'living' });
  });

  it('reports configs it cannot parse instead of throwing', async () => {
    el.setConfig({ type: 'custom:floorplan-card', floorplan: { rooms: 'nope' } });
    expect(el._error).toBe('');
    el.setConfig(null);
    expect(el._error).toMatch(/Invalid/);
  });
});
