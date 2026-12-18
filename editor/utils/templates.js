import { MOCK_CONFIG } from '../../src/mockData.js';

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function buildDemoHouseConfig() {
  const fp = MOCK_CONFIG.floorplan || {};
  return deepClone({
    title: MOCK_CONFIG.title || 'Smart Home Demo',
    north_offset: MOCK_CONFIG.north_offset || 0,
    scale_factor: 1,
    levels: 1,
    floors: [],
    rooms: (fp.rooms || []).map((r) => ({ ...r, open_walls: r.open_walls || [] })),
    doors: fp.doors || [],
    windows: fp.windows || [],
    entities: MOCK_CONFIG.entities || [],
    aesthetics: fp.aesthetics || [],
  });
}

function buildApartment1BConfig() {
  return deepClone({
    title: 'Modern 1B Apartment',
    north_offset: 0,
    scale_factor: 1,
    levels: 1,
    floors: [],
    rooms: [
      { id: 'living', name: 'Living', color: '#e2e8f0', points: [[0, 0], [440, 0], [440, 340], [0, 340]], open_walls: [1] },
      { id: 'kitchen', name: 'Kitchen', color: '#fef3c7', points: [[440, 0], [720, 0], [720, 340], [440, 340]], open_walls: [3] },
      { id: 'bedroom', name: 'Bedroom', color: '#dbeafe', points: [[0, 340], [420, 340], [420, 660], [0, 660]], open_walls: [] },
      { id: 'bath', name: 'Bathroom', color: '#d1fae5', points: [[420, 340], [720, 340], [720, 660], [420, 660]], open_walls: [] },
    ],
    doors: [
      { x: 200, z: 340, w: 85, h: 210, rot: 0, swing: 'in', door_type: 'standard' },
      { x: 520, z: 340, w: 80, h: 210, rot: 0, swing: 'in', door_type: 'standard' },
      { x: 70, z: 0, w: 95, h: 215, rot: 0, swing: 'in', door_type: 'standard' },
    ],
    windows: [
      { x: 260, z: 0, w: 160, h: 130, y: 90, rot: 0, window_type: 'standard' },
      { x: 580, z: 0, w: 120, h: 110, y: 100, rot: 0, window_type: 'standard' },
      { x: 200, z: 660, w: 150, h: 130, y: 90, rot: 0, window_type: 'standard' },
    ],
    entities: [
      { entity_id: 'light.living_main', room: 'living', type: 'light', x: 220, z: 170 },
      { entity_id: 'media_player.living_tv', room: 'living', type: 'tv_wall', x: 220, z: 22 },
      { entity_id: 'climate.living_ac', room: 'living', type: 'ac_wall', x: 24, z: 160, rot: 90 },
      { entity_id: 'light.kitchen', room: 'kitchen', type: 'light', x: 140, z: 170 },
      { entity_id: 'light.bedroom', room: 'bedroom', type: 'light', x: 210, z: 160 },
      { entity_id: 'fan.bedroom_ceiling', room: 'bedroom', type: 'fan_ceiling', x: 210, z: 160 },
      { entity_id: 'light.bathroom', room: 'bath', type: 'light', x: 150, z: 160 },
    ],
    aesthetics: [
      { id: 'sofa_1', type: 'sofa', room: 'living', x: 220, z: 230, w: 220, d: 90, rot: 0, color: '#64748b' },
      { id: 'table_1', type: 'coffee_table', room: 'living', x: 220, z: 140, w: 110, d: 60, rot: 0, color: '#92400e' },
      { id: 'tv_unit_1', type: 'tv_stand', room: 'living', x: 220, z: 42, w: 160, d: 45, rot: 0, color: '#334155', entity_id: 'media_player.living_tv' },
      { id: 'plant_1', type: 'plant', room: 'living', x: 380, z: 60, w: 50, d: 50, rot: 0, color: '#16a34a' },
      { id: 'counter_1', type: 'kitchen_counter', room: 'kitchen', x: 220, z: 170, w: 220, d: 65, rot: 90, color: '#e2e8f0' },
      { id: 'fridge_1', type: 'fridge_double', room: 'kitchen', x: 220, z: 50, w: 92, d: 74, rot: 90, color: '#cbd5e1' },
      { id: 'dining_1', type: 'table_rect', room: 'kitchen', x: 95, z: 190, w: 130, d: 85, rot: 90, color: '#92400e' },
      { id: 'bed_1', type: 'bed', room: 'bedroom', x: 200, z: 200, w: 160, d: 200, rot: 180, color: '#e2e8f0' },
      { id: 'wardrobe_1', type: 'wardrobe', room: 'bedroom', x: 370, z: 160, w: 150, d: 60, rot: 90, color: '#78350f' },
      { id: 'shower_1', type: 'shower', room: 'bath', x: 230, z: 245, w: 100, d: 100, rot: 0, color: '#e0f2fe' },
      { id: 'toilet_1', type: 'toilet', room: 'bath', x: 80, z: 265, w: 45, d: 65, rot: 180, color: '#f8fafc' },
      { id: 'sink_1', type: 'sink', room: 'bath', x: 160, z: 45, w: 70, d: 48, rot: 0, color: '#f8fafc' },
    ],
  });
}

function buildStudioLoftConfig() {
  return deepClone({
    title: 'Studio Loft',
    north_offset: 0,
    scale_factor: 1,
    levels: 1,
    floors: [],
    rooms: [
      { id: 'loft', name: 'Main Loft', color: '#e2e8f0', points: [[0, 0], [640, 0], [640, 480], [0, 480]], open_walls: [] },
      { id: 'bath', name: 'Bath', color: '#d1fae5', points: [[440, 480], [640, 480], [640, 680], [440, 680]], open_walls: [] },
    ],
    doors: [
      { x: 90, z: 480, w: 90, h: 210, rot: 0, swing: 'in', door_type: 'standard' },
      { x: 520, z: 480, w: 80, h: 210, rot: 0, swing: 'in', door_type: 'standard' },
    ],
    windows: [
      { x: 220, z: 0, w: 220, h: 150, y: 80, rot: 0, window_type: 'standard' },
      { x: 500, z: 0, w: 160, h: 150, y: 80, rot: 0, window_type: 'standard' },
    ],
    entities: [
      { entity_id: 'light.loft_lounge', room: 'loft', type: 'light', x: 180, z: 220 },
      { entity_id: 'light.loft_desk', room: 'loft', type: 'light', x: 490, z: 140 },
      { entity_id: 'media_player.loft_speaker', room: 'loft', type: 'speaker', x: 340, z: 42 },
      { entity_id: 'sensor.loft_pc', room: 'loft', type: 'desktop_pc', x: 520, z: 75 },
      { entity_id: 'light.bath', room: 'bath', type: 'light', x: 100, z: 100 },
    ],
    aesthetics: [
      { id: 'bed_loft', type: 'bed', room: 'loft', x: 120, z: 140, w: 150, d: 190, rot: 0, color: '#e2e8f0' },
      { id: 'sofa_loft', type: 'sofa', room: 'loft', x: 280, z: 360, w: 200, d: 88, rot: 180, color: '#475569' },
      { id: 'desk_loft', type: 'desk', room: 'loft', x: 520, z: 80, w: 140, d: 70, rot: 0, color: '#78350f' },
      { id: 'rug_loft', type: 'rug', room: 'loft', x: 280, z: 280, w: 220, d: 150, rot: 0, color: '#b45309' },
      { id: 'toilet_loft', type: 'toilet', room: 'bath', x: 150, z: 150, w: 45, d: 65, rot: 180, color: '#f8fafc' },
      { id: 'shower_loft', type: 'shower', room: 'bath', x: 55, z: 145, w: 90, d: 90, rot: 0, color: '#e0f2fe' },
    ],
  });
}

export const EDITOR_TEMPLATES = [
  { id: 'demo_house', build: buildDemoHouseConfig },
  { id: 'apartment_1b', build: buildApartment1BConfig },
  { id: 'studio_loft', build: buildStudioLoftConfig },
];

export function getTemplateConfig(templateId) {
  const tpl = EDITOR_TEMPLATES.find((t) => t.id === templateId);
  return tpl ? tpl.build() : null;
}
