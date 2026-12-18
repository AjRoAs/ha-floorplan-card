/**
 * Configuración demo para desarrollo local.
 * Misma estructura que la config de Lovelace; la tarjeta recibe un objeto
 * equivalente vía setConfig() en Home Assistant.
 * Ver docs/CONFIG_FORMAT.md para el formato y el flujo de configuración.
 */
export const MOCK_CONFIG = {
  title: "Vista Previa Desarrollo",
  north_offset: 90,
  floorplan: {
  rooms: [
    {
      id: "visitorRestroom",
      name: "Baño Visitantes",
      color: "#e2e8f0",
      points: [
        [398, 0],
        [275, 0],
        [275, 154],
        [398, 154],
      ],
    },
    {
      id: "entry",
      name: "Pasillo",
      color: "#e2e8f0",
      points: [
        [0, 154],
        [398, 154],
        [398, 79],
        [872, 79],
        [872, 210],
        [498, 210],
        [498, 283],
        [0, 283],
      ],
    },
    {
      id: "living",
      name: "Living Comedor",
      color: "#e2e8f0",
      points: [
        [872, 79],
        [1661, 79],
        [1661, 489],
        [1087, 489],
        [1087, 210],
        [872, 210],
      ],
    },
    {
      id: "estar",
      name: "Estar",
      color: "#cbd5e1",
      points: [
        [754, 210],
        [834, 210],
        [834, 403],
        [1087, 403],
        [1087, 647],
        [754, 647],
      ],
    },
    {
      id: "2bath",
      name: "Baño Secundario",
      color: "#94a3b8",
      points: [
        [834, 210],
        [1087, 210],
        [1087, 403],
        [834, 403],
      ],
    },
    {
      id: "kitchen",
      name: "Cocina",
      color: "#94a3b8",
      points: [
        [498, 210],
        [754, 210],
        [754, 640],
        [658, 640],
        [658, 972],
        [474, 972],
        [474, 735],
        [484, 735],
        [484, 476],
        [498, 476],
      ],
    },
    {
      id: "logia",
      name: "Logia",
      color: "#94a3b8",
      points: [
        [308, 972],
        [474, 972],
        [474, 735],
        [308, 735],
      ],
      open_walls: [0],
    },
    {
      id: "office",
      name: "Oficina",
      color: "#94a3b8",
      points: [
        [308, 735],
        [484, 735],
        [484, 475],
        [498, 475],
        [498, 403],
        [308, 403],
      ],
    },
    {
      id: "3bath",
      name: "Baño Oficina",
      color: "#94a3b8",
      points: [
        [308, 283],
        [498, 283],
        [498, 403],
        [308, 403],
      ],
    },
    {
      id: "2dorm",
      name: "Dormitorio Secundario",
      color: "#94a3b8",
      points: [
        [658, 972],
        [944, 972],
        [944, 647],
        [658, 647],
      ],
    },
    {
      id: "mdorm",
      name: "Magdalenita",
      color: "#94a3b8",
      points: [
        [944, 972],
        [1264, 972],
        [1264, 647],
        [944, 647],
      ],
    },
    {
      id: "1bath",
      name: "Baño Principal",
      color: "#cbd5e1",
      points: [
        [1661, 489],
        [1661, 647],
        [1388, 647],
        [1388, 489],
      ],
    },
    {
      id: "1dorm",
      name: "Dormitorio Principal",
      color: "#f8fafc",
      points: [
        [1264, 972],
        [1661, 972],
        [1661, 647],
        [1388, 647],
        [1388, 567],
        [1085, 567],
        [1085, 647],
        [1264, 647],
        [1264, 972],
      ],
    },
    {
      id: "balcony_living",
      name: "Balcón Living",
      color: "#d0d3cc",
      points: [
        [1661, 79],
        [1661, 489],
        [1790, 489],
        [1790, 79],
      ],
      open_walls: [1, 2, 3],
    },
    {
      id: "balcony_dorm",
      name: "Balcón Dormitorio",
      color: "#d0d3cc",
      points: [
        [1661, 972],
        [1661, 647],
        [1790, 647],
        [1790, 972],
      ],
      open_walls: [1, 2, 3],
    },
  ],
  windows: [
    { x: 1661, z: 284, w: 410, height_percent: 100, y: 0, rot: 90 }, // eslint-disable-line
    { x: 1661, z: 810, w: 325, height_percent: 100, y: 0, rot: 90 },
    { x: 1462, z: 972, w: 150, rot: 0 },
    { x: 1661, z: 400, w: 80, rot: 90 },
    { x: 1100, z: 972, w: 120, rot: 0 },
    { x: 800, z: 972, w: 120, rot: 0 },
    { x: 383.5, z: 972, w: 151, height_percent: 100, y: 0, rot: 0 },
    { x: 474, z: 932, w: 80, height_percent: 100, y: 0, rot: 90 },
    { x: 474, z: 810, w: 146, height_percent: 60, y: 100, rot: 90 },
    {
      x: 1661,
      z: 400,
      w: 80,
      h: 120,
      y: 0,
      rot: 90,
      entities: ["cover.living_balcony", "binary_sensor.living_balcony"],
    },
  ],
  doors: [
    {
      x: 100,
      z: 283,
      w: 90,
      h: 210,
      rot: 0,
      entities: ["binary_sensor.entry_door"],
    },
    {
      x: 872,
      z: 150,
      w: 90,
      h: 210,
      rot: 90,
      swing: "out",
      entities: ["binary_sensor.living_door"],
    },
    {
      x: 498,
      z: 600,
      w: 80,
      h: 210,
      rot: 90,
      swing: "in",
      entities: ["binary_sensor.kitchen_door"],
    },
  ],
  aesthetics: [
    // Living Comedor (minX: 872, minZ: 79, width ~789, depth ~410)
    { id: "rug_living", type: "rug", room: "living", x: 260, z: 140, w: 240, d: 170, rot: 0, color: "#8b5cf6" },
    { id: "sofa_living", type: "sofa", room: "living", x: 280, z: 260, w: 200, d: 90, rot: 180, color: "#8b7355" },
    { id: "coffee_living", type: "coffee_table", room: "living", x: 325, z: 175, w: 110, d: 55, rot: 0, color: "#8b6914" },
    { id: "tv_living", type: "tv", room: "living", x: 305, z: 50, w: 150, d: 42, rot: 0, color: "#475569", entity_id: "media_player.living_tv" },
    { id: "fireplace_living", type: "fireplace", room: "living", x: 560, z: 20, w: 120, d: 45, rot: 0, color: "#57534e", entity_id: "switch.fireplace" },
    { id: "table_dining", type: "table_rect", room: "living", x: 570, z: 210, w: 160, d: 90, rot: 0, color: "#8b6914" },
    { id: "plant_living", type: "plant", room: "living", x: 720, z: 330, w: 45, d: 45, rot: 0, color: "#3a7d44" },
    // Oficina (minX: 308, minZ: 403, w: 176, d: 332)
    { id: "desk_office", type: "desk", room: "office", x: 25, z: 80, w: 120, d: 60, rot: 0, color: "#7c6248" },
    { id: "bookshelf_office", type: "bookshelf", room: "office", x: 25, z: 260, w: 115, d: 34, rot: 0, color: "#785a3a" },
    // Cocina (minX: 474, minZ: 210)
    { id: "counter_kitchen", type: "kitchen_counter", room: "kitchen", x: 40, z: 40, w: 170, d: 58, rot: 0, color: "#94a3b8" },
    { id: "stove_kitchen", type: "stove", room: "kitchen", x: 215, z: 40, w: 60, d: 58, rot: 0, color: "#64748b" },
    { id: "fridge_kitchen", type: "fridge", room: "kitchen", x: 195, z: 250, w: 68, d: 68, rot: 0, color: "#cbd5e1" },
    // Logia (minX: 308, minZ: 735, w: 166, d: 237)
    { id: "washer_logia", type: "washer", room: "logia", x: 20, z: 30, w: 60, d: 60, rot: 0, color: "#e2e8f0" },
    // Dormitorio Principal (minX: 1085, minZ: 567)
    { id: "bed_master", type: "bed", room: "1dorm", x: 340, z: 120, w: 170, d: 210, rot: 0, color: "#9ea8c8" },
    { id: "nightstand_master", type: "nightstand", room: "1dorm", x: 280, z: 125, w: 48, d: 44, rot: 0, color: "#7c6248" },
    { id: "wardrobe_master", type: "wardrobe", room: "1dorm", x: 20, z: 10, w: 180, d: 55, rot: 0, color: "#8b7355" },
    // Dormitorio Secundario (minX: 658, minZ: 647, w: 286, d: 325)
    { id: "bed_2dorm", type: "bed", room: "2dorm", x: 80, z: 70, w: 140, d: 200, rot: 0, color: "#93c5fd" },
    // Magdalenita (minX: 944, minZ: 647, w: 320, d: 325)
    { id: "crib_mdorm", type: "crib", room: "mdorm", x: 100, z: 90, w: 120, d: 65, rot: 0, color: "#e2e8f0" },
    // Baño Principal (minX: 1388, minZ: 489, w: 273, d: 158)
    { id: "bathtub_1bath", type: "bathtub", room: "1bath", x: 185, z: 10, w: 72, d: 138, rot: 0, color: "#cce8f4" },
    { id: "toilet_1bath", type: "toilet", room: "1bath", x: 25, z: 15, w: 40, d: 62, rot: 0, color: "#e8e8e8" },
    { id: "sink_1bath", type: "sink", room: "1bath", x: 95, z: 12, w: 55, d: 44, rot: 0, color: "#e8e8e8" },
    // Balcón Living (minX: 1661, minZ: 79, w: 129, d: 410)
    { id: "grill_balcony", type: "grill", room: "balcony_living", x: 25, z: 60, w: 80, d: 50, rot: 90, color: "#334155" },
    { id: "plant_balcony", type: "plant", room: "balcony_living", x: 40, z: 320, w: 45, d: 45, rot: 0, color: "#22c55e" },
  ],
  }, // end floorplan
  entities: [
    {
      entity_id: "light.living_main",
      room: "living",
      type: "light",
      light_type: "bulb",
      x: 400,
      z: 200,
      height_offset: 0.8,
    },
    {
      entity_id: "media_player.living_speaker",
      room: "living",
      type: "speaker",
      x: 515,
      z: 85,
      height_offset: 0.4,
    },
    {
      entity_id: "climate.living_ac",
      room: "living",
      type: "ac_wall",
      x: 170,
      z: 35,
      height_offset: 0.86,
    },
    {
      entity_id: "fan.master_fan",
      room: "1dorm",
      type: "fan_ceiling",
      x: 420,
      z: 220,
      height_offset: 0.95,
    },
    {
      entity_id: "lock.front_door",
      room: "entry",
      type: "lock",
      x: 160,
      z: 240,
      height_offset: 0.45,
    },
    {
      entity_id: "person.alex",
      room: "office",
      type: "person",
      x: 90,
      z: 170,
      height_offset: 0.4,
    },
    {
      entity_id: "light.living_spot",
      room: "living",
      type: "light",
      light_type: "spot",
      x: 700,
      z: 50,
      fov: 45,
      target_offset: { x: -10, z: -50 },
      height_offset: 0.98,
    },
    {
      entity_id: "light.kitchen_strip",
      room: "kitchen",
      type: "light",
      light_type: "strip",
      x: 50,
      z: 50,
      length: 200,
      rot: 90,
      height_offset: 0,
    },
    {
      entity_id: "light.office_bulb",
      room: "office",
      type: "light",
      light_type: "bulb",
    },
    {
      entity_id: "sensor.temp_living",
      room: "living",
      type: "sensor",
      x: 50,
      z: 50,
    },
    {
      entity_id: "sensor.temp_master",
      room: "1dorm",
      type: "sensor",
      x: 100,
      z: 100,
    },
    { entity_id: "sensor.temp_exterior", room: null, type: "sensor" },
    {
      entity_id: "camera.backyard",
      room: "living",
      type: "camera",
      x: 800,
      z: 400,
      target_offset: { x: 200, z: 200 },
      fov: 45,
      fov_range: 800,
    },
  ],
};

/** Config multi-piso para probar selector de pisos */
export const MOCK_CONFIG_MULTI_LEVEL = {
  title: "Casa 2 Pisos",
  north_offset: 90,
  floorplan: {
    floors: [
      {
        id: 0,
        name: "Planta Baja",
        rooms: [
          {
            id: "living_pb",
            name: "Living",
            color: "#e2e8f0",
            points: [
              [0, 0],
              [400, 0],
              [400, 300],
              [0, 300],
            ],
          },
          {
            id: "kitchen_pb",
            name: "Cocina",
            color: "#d0d3cc",
            points: [
              [400, 0],
              [600, 0],
              [600, 200],
              [400, 200],
            ],
          },
        ],
        windows: [{ x: 400, z: 150, w: 120, h: 100, y: 90, rot: 90 }],
        doors: [
          {
            x: 200,
            z: 300,
            w: 90,
            h: 210,
            rot: 0,
            swing: "in",
            entities: ["binary_sensor.door_pb"],
          },
        ],
      },
      {
        id: 1,
        name: "Piso 1",
        rooms: [
          {
            id: "dorm_p1",
            name: "Dormitorio",
            color: "#bebe9e",
            points: [
              [0, 0],
              [400, 0],
              [400, 300],
              [0, 300],
            ],
          },
          {
            id: "bath_p1",
            name: "Baño",
            color: "#d0d3cc",
            points: [
              [400, 0],
              [500, 0],
              [500, 200],
              [400, 200],
            ],
          },
        ],
        windows: [{ x: 400, z: 100, w: 120, h: 120, y: 0, rot: 90 }],
        doors: [],
      },
    ],
  },
  entities: [
    { entity_id: "light.living_pb", room: "living_pb", type: "light", light_type: "bulb" },
    { entity_id: "sensor.temp_pb", room: "living_pb", type: "sensor" },
    { entity_id: "light.dorm_p1", room: "dorm_p1", type: "light", light_type: "bulb" },
  ],
};

export const MOCK_HASS = {
  states: {
    "light.living_main": {
      state: "on",
      attributes: {
        friendly_name: "Luz Principal",
        brightness: 255,
        rgb_color: [255, 200, 100],
      },
    },
    "light.living_spot": {
      state: "on",
      attributes: {
        friendly_name: "Foco Esquina",
        brightness: 255,
        rgb_color: [100, 100, 255],
      },
    },
    "light.kitchen_strip": {
      state: "on",
      attributes: {
        friendly_name: "Tira LED Cocina",
        brightness: 100,
        rgb_color: [255, 0, 0],
      },
    },
    "sensor.temp_living": {
      state: "24.5",
      attributes: { friendly_name: "Temp Living", unit_of_measurement: "°C" },
    },
    "sensor.temp_master": {
      state: "19.0",
      attributes: {
        friendly_name: "Temp Principal",
        unit_of_measurement: "°C",
      },
    },
    "sensor.temp_exterior": {
      state: "30.0",
      attributes: { friendly_name: "Temp Exterior", unit_of_measurement: "°C" },
    },
    "camera.backyard": {
      state: "idle",
      attributes: { friendly_name: "Camara Terraza", entity_picture: "" },
    },
    "sun.sun": {
      state: "above_horizon",
      attributes: {
        elevation: 45,
        azimuth: 180,
        next_dawn: "2023-01-01T06:00:00+00:00",
      },
    },
    "binary_sensor.entry_door": {
      state: "off",
      attributes: { friendly_name: "Puerta Entrada", device_class: "door" },
    },
    "binary_sensor.living_door": {
      state: "open",
      attributes: { friendly_name: "Puerta Living", device_class: "door" },
    },
    "binary_sensor.kitchen_door": {
      state: "on",
      attributes: { friendly_name: "Puerta Cocina", device_class: "door" },
    },
    "media_player.living_tv": {
      state: "playing",
      attributes: { friendly_name: "Smart TV Living", media_title: "Netflix 4K" },
    },
    "media_player.living_speaker": {
      state: "playing",
      attributes: { friendly_name: "Parlante Living", media_title: "Lo-Fi Chill" },
    },
    "switch.fireplace": {
      state: "on",
      attributes: { friendly_name: "Chimenea Living" },
    },
    "climate.living_ac": {
      state: "cool",
      attributes: { friendly_name: "AC Living", temperature: 22 },
    },
    "fan.master_fan": {
      state: "on",
      attributes: { friendly_name: "Ventilador Principal", percentage: 66 },
    },
    "lock.front_door": {
      state: "locked",
      attributes: { friendly_name: "Cerradura Entrada" },
    },
    "person.alex": {
      state: "home",
      attributes: { friendly_name: "Alex" },
    },
  },
  callService: (domain, service, data) =>
    console.log(`[HASS Service] ${domain}.${service}`, data),
  themes: { darkMode: true },
};
