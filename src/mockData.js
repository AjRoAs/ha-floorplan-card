export const MOCK_CONFIG = {
  title: "Vista Previa Desarrollo",
  north_offset: 90, // 0 = Top is North. 90 = Right is North.
  // max dimensions in the appartment ar 1661 x 972, so we can use those as a reference for scaling and positioning
  //
  // ROOM CONFIGURATION:
  // Room center is automatically calculated from the polygon points (centroid).
  // You can optionally provide an explicit center property to override the auto-calculation.
  // Example: { id: 'room1', name: 'Living', color: '#e2e8f0', points: [[0,0], [100,0], [100,100], [0,100]] }
  //         Center will be auto-calculated as {x: 50, z: 50}
  // Or with explicit center: { ..., center: { x: 60, z: 40 } } (this overrides the default calculation)
  //
  // OPTIONAL WALLS (for terraces/balconies):
  // Use the 'walls' property to specify which wall segments to draw.
  // walls: [0, 1, 2] means draw walls between points 0-1, 1-2, and 2-3
  // If walls is omitted, all walls are drawn (closed room)
  // Example: { ..., points: [[0,0], [100,0], [100,100], [0,100]], walls: [0, 2, 3] }
  //         This draws walls on segments 0 (bottom), 2 (top), and 3 (left), leaving segment 1 (right) open
  rooms: [
    { id: 'visitorRestroom', name: 'Baño Visitantes', color: '#d0d3cc', points: [[398, 0], [275, 0], [275, 154], [398, 154]] },
    { id: 'entry', name: 'Pasillo', color: '#7e7e7e', points: [[0, 154], [398, 154], [398, 79], [872, 79], [872, 210], [498, 210], [498, 283], [0, 283]] },
    { id: 'living', name: 'Living Comedor', color: '#a18873', points: [[872, 79], [1661, 79], [1661, 489], [1087, 489], [1087, 210], [872, 210]] },
    { id: 'estar', name: 'Estar', color: '#a18873', points: [[754, 210], [834, 210], [834, 403], [1087, 403], [1087, 647], [754, 647]] },
    { id: '2bath', name: 'Baño Secundario', color: '#d0d3cc', points: [[834, 210], [1087, 210], [1087, 403], [834, 403]] },
    { id: 'kitchen', name: 'Cocina', color: '#d0d3cc', points: [[498, 210], [754, 210], [754, 640], [658, 640], [658, 972], [474, 972], [474, 735], [484, 735], [484, 476], [498, 476]] },
    { id: 'logia', name: 'Logia', color: '#d0d3cc', points: [[308, 972], [474, 972], [474, 735], [308, 735]], walls: [1, 2, 3] },
    { id: 'office', name: 'Oficina', color: '#bebe9e', points: [[308, 735], [484, 735], [484, 475], [498, 475], [498, 403], [308, 403]] },
    { id: '3bath', name: 'Baño Oficina', color: '#d0d3cc', points: [[308, 283], [498, 283], [498, 403], [308, 403]] },
    { id: '2dorm', name: 'Dormitorio Secundario', color: '#bebe9e', points: [[658, 972], [944, 972], [944, 647], [658, 647]] },
    { id: 'mdorm', name: 'Magdalenita', color: '#bebe9e', points: [[944, 972], [1264, 972], [1264, 647], [944, 647]] },
    { id: '1bath', name: 'Baño Principal', color: '#d0d3cc', points: [[1661, 489], [1661, 647], [1388, 647], [1388, 489]] },
    { id: '1dorm', name: 'Dormitorio Principal', color: '#bebe9e', points: [[1264, 972], [1661, 972], [1661, 647], [1388, 647], [1388, 567], [1085, 567], [1085, 647], [1264, 647], [1264, 972]] },
    // Examples of terraces/balconies with optional walls
    { id: 'balcony_living', name: 'Balcón Living', color: '#d0d3cc', points: [[1661, 79], [1661, 489], [1790, 489], [1790, 79]], walls: [0, 3] }, // 3 walls, open front
    { id: 'balcony_dorm', name: 'Balcón Dormitorio', color: '#d0d3cc', points: [[1661, 972], [1661, 647], [1790, 647], [1790, 972]], walls: [0] } // Only 1 wall (left side)
  ],
  windows: [
    // WINDOW CONFIGURATION OPTIONS:
    // { x: number, z: number,
    //   w?: number or width_percent?: number (0-100, % of wall length),
    //   h?: number or height_percent?: number (0-100, % of wall height),
    //   y?: number (elevation from floor, defaults to WINDOW_ELEVATION=90cm),
    //   rot?: number (rotation, 0=parallel to X, 90=parallel to Z) }
    //
    // If w is not provided but width_percent is, width is calculated as:
    //   w = (width_percent / 100) * 1661 (default wall length in cm)
    // If h is not provided but height_percent is, height is calculated as:
    //   h = (height_percent / 100) * WALL_HEIGHT (defaults to 260cm)
    //
    // If y is not provided, WINDOW_ELEVATION constant (90cm) is used
    
    //Ventanas del living comedor
    { x: 1661, z: 284, w: 410, height_percent: 100, y: 0, rot: 90 },
    // Ventanas dormitorio principal
    { x: 1661, z: 810, w: 325, height_percent: 100, y: 0, rot: 90 },
    { x: 1462, z: 972, w: 150, rot: 0 },
    //ventana baño principal
    { x: 1661, z: 400, w: 80, rot: 90 },
    //ventana magdalenita
    { x: 1100, z: 972, w: 120, rot: 0 },
    //ventana dormitorio secundario
    { x: 800, z: 972, w: 120, rot: 0 },
    //ventana cocina y logia
    { x: 383.5, z: 972, w: 151, height_percent: 100, y: 0, rot: 0 },
    { x: 474, z: 932, w: 80, height_percent: 100, y: 0, rot: 90 },
    { x: 474, z: 810, w: 146, height_percent: 60, y: 100, rot: 90 }
  ],
  doors: [
    // DOOR CONFIGURATION OPTIONS:
    // { x: number, z: number, 
    //   w?: number (width, defaults to DOOR_WIDTH=90cm),
    //   h?: number (height, defaults to DOOR_HEIGHT=210cm),
    //   rot?: number (rotation, 0=parallel to X, 90=parallel to Z),
    //   swing?: 'in' | 'out' (direction: 'in'=inward, 'out'=outward, defaults to 'in'),
    //   entity_id?: string (sensor for door state, e.g., binary_sensor.door_entry_open) }
    //
    // If entity_id is provided and the entity state is 'on' or 'open', door renders as open
    // swing='in' makes door open inward with arc inside, swing='out' makes it open outward
    { x: 100, z: 283, w: 90, h: 210, rot: 0, swing: 'in', entity_id: 'binary_sensor.entry_door' },
    { x: 872, z: 150, w: 90, h: 210, rot: 90, swing: 'out', entity_id: 'binary_sensor.living_door' },
    { x: 498, z: 600, w: 80, h: 210, rot: 90, swing: 'in', entity_id: 'binary_sensor.kitchen_door' }
  ],
  entities: [
    // ENTITY CONFIGURATION OPTIONS:
    // { entity_id: string, room: string, type: 'light'|'camera'|'sensor'|'switch', 
    //   x?: number (cm, relative to room origin), 
    //   z?: number (cm, relative to room origin),
    //   height_offset?: number (0-1, 0=floor, 1=ceiling),
    //   rot?: number (rotation in degrees),
    //   light_type?: 'bulb'|'spot'|'strip',
    //   angle?: number (for spotlights, deg),
    //   target_offset?: {x?, z?} (for spotlights),
    //   length?: number (for strip lights, cm),
    //   width_percent?: number (for windows, 0-100) }
    //
    // If position properties (x, z, height_offset) are omitted, defaults are applied:
    // - light: x:100cm, z:100cm, height_offset:0.8
    // - camera: x:50cm, z:50cm, height_offset:0.9  
    // - sensor: x:150cm, z:75cm, height_offset:0.5
    // - switch: x:120cm, z:20cm, height_offset:0.4
    
    // Examples with explicit positions:
    { entity_id: 'light.living_main', room: 'living', type: 'light', light_type: 'bulb', x: 400, z: 200, height_offset: 0.8 },
    { entity_id: 'light.living_spot', room: 'living', type: 'light', light_type: 'spot', x: 700, z: 50, angle: 45, target_offset: {x: -100, z: -50}, height_offset: 0.98 },
    { entity_id: 'light.kitchen_strip', room: 'kitchen', type: 'light', light_type: 'strip', x: 50, z: 50, length: 200, rot: 90, height_offset: 0 },
    
    // Examples using default positions (omitted x, z):
    { entity_id: 'light.office_bulb', room: 'office', type: 'light', light_type: 'bulb' },
    { entity_id: 'sensor.temp_living', room: 'living', type: 'sensor', x: 50, z: 50 },
    { entity_id: 'sensor.temp_master', room: '1dorm', type: 'sensor', x: 100, z: 100 },
    { entity_id: 'sensor.temp_exterior', room: null, type: 'sensor' }, // Exterior by default
    
    // Camera with default position:
    { entity_id: 'camera.backyard', room: 'living', type: 'camera', rot: 45 }
  ]
};

export const MOCK_HASS = {
  states: {
    'light.living_main': { state: 'on', attributes: { friendly_name: 'Luz Principal', brightness: 255, rgb_color: [255, 200, 100] } },
    'light.living_spot': { state: 'on', attributes: { friendly_name: 'Foco Esquina', brightness: 180, rgb_color: [100, 100, 255] } },
    'light.kitchen_strip': { state: 'on', attributes: { friendly_name: 'Tira LED Cocina', brightness: 100, rgb_color: [255, 0, 0] } },
    'sensor.temp_living': { state: '24.5', attributes: { friendly_name: 'Temp Living', unit_of_measurement: '°C' } },
    'sensor.temp_master': { state: '19.0', attributes: { friendly_name: 'Temp Principal', unit_of_measurement: '°C' } },
    'sensor.temp_exterior': { state: '30.0', attributes: { friendly_name: 'Temp Exterior', unit_of_measurement: '°C' } },
    'camera.backyard': { state: 'idle', attributes: { friendly_name: 'Camara Terraza', entity_picture: '' } },
    'sun.sun': { state: 'above_horizon', attributes: { elevation: 45, azimuth: 180, next_dawn: "2023-01-01T06:00:00+00:00" } },
    // Door sensors
    'binary_sensor.entry_door': { state: 'off', attributes: { friendly_name: 'Puerta Entrada', device_class: 'door' } },
    'binary_sensor.living_door': { state: 'open', attributes: { friendly_name: 'Puerta Living', device_class: 'door' } },
    'binary_sensor.kitchen_door': { state: 'on', attributes: { friendly_name: 'Puerta Cocina', device_class: 'door' } }
  },
  callService: (domain, service, data) => console.log(`[HASS Service] ${domain}.${service}`, data),
  themes: { darkMode: true }
};
