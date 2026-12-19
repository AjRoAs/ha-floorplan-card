// Multi-floor defaults
export const FLOOR_DEFAULTS = {
  levels: 1,
  FLOOR_HEIGHT: 300,       // cm — total height per floor (slab to slab)
  FLOOR_SLAB_THICKNESS: 20, // cm — concrete slab between floors
};

// Floor material / texture presets (tinted by room.color)
export const FLOOR_MATERIALS = [
  { id: 'default',  defaultColor: '#e2e8f0' },
  { id: 'wood',     defaultColor: '#b5885a' },
  { id: 'carpet',   defaultColor: '#94a3b8' },
  { id: 'stone',    defaultColor: '#8b8d8e' },
  { id: 'ceramic',  defaultColor: '#d9e2ec' },
  { id: 'grass',    defaultColor: '#4d8b55' },
  { id: 'dirt',     defaultColor: '#8d6e53' },
  { id: 'concrete', defaultColor: '#9ca3af' },
  { id: 'marble',   defaultColor: '#e7e5e4' },
];

// Door and Window Types
export const DOOR_TYPES = ['single', 'double', 'swing-both', 'folding', 'sliding', 'custom'];
export const WINDOW_TYPES = ['standard', 'sliding', 'picture', 'picture-double', 'picture-triple', 'french', 'full-wall', 'casement', 'custom'];

// Aesthetic (furniture/decoration) types — no HA entity logic, purely visual
// w/d = default footprint in cm; h3d = 3D height in cm; color = default fill color
export const AESTHETIC_TYPES = [
  // Living & Dining
  { id: 'sofa',            label: 'Sofa',            category: 'living',  w: 200, d: 90,  h3d: 85,  color: '#8b7355' },
  { id: 'armchair',        label: 'Armchair',        category: 'living',  w: 85,  d: 85,  h3d: 82,  color: '#9a7b5c' },
  { id: 'recliner',        label: 'Recliner',        category: 'living',  w: 95,  d: 105, h3d: 95,  color: '#7c5d43' },
  { id: 'bench',           label: 'Bench',           category: 'living',  w: 140, d: 45,  h3d: 48,  color: '#926c44' },
  { id: 'coffee_table',    label: 'Coffee Table',    category: 'living',  w: 110, d: 60,  h3d: 42,  color: '#8b6914' },
  { id: 'side_table',      label: 'Side Table',      category: 'living',  w: 48,  d: 48,  h3d: 55,  color: '#9a7432' },
  { id: 'table_round',     label: 'Round Table',     category: 'living',  w: 90,  d: 90,  h3d: 75,  color: '#8b6914' },
  { id: 'table_rect',      label: 'Rect. Table',     category: 'living',  w: 140, d: 80,  h3d: 75,  color: '#8b6914' },
  { id: 'cabinet_table',   label: 'Cabinet Table',   category: 'living',  w: 120, d: 50,  h3d: 80,  color: '#7c5d43' },
  { id: 'chair',           label: 'Chair',           category: 'living',  w: 50,  d: 50,  h3d: 80,  color: '#8b7355' },
  { id: 'tv',              label: 'TV Console',      category: 'living',  w: 150, d: 45,  h3d: 55,  color: '#475569' },
  { id: 'tv_wall',         label: 'Wall TV',         category: 'living',  w: 125, d: 8,   h3d: 72,  color: '#0f172a' },
  { id: 'bookshelf',       label: 'Bookshelf',       category: 'living',  w: 120, d: 35,  h3d: 200, color: '#785a3a' },
  { id: 'fireplace',       label: 'Fireplace',       category: 'living',  w: 120, d: 45,  h3d: 110, color: '#57534e' },
  { id: 'piano',           label: 'Piano',           category: 'living',  w: 145, d: 60,  h3d: 105, color: '#1e293b' },
  // Bedroom & Office
  { id: 'bed',             label: 'Bed',             category: 'bedroom', w: 160, d: 210, h3d: 55,  color: '#9ea8c8' },
  { id: 'nightstand',      label: 'Nightstand',      category: 'bedroom', w: 50,  d: 45,  h3d: 55,  color: '#7c6248' },
  { id: 'crib',            label: 'Baby Crib',       category: 'bedroom', w: 120, d: 65,  h3d: 95,  color: '#e2e8f0' },
  { id: 'desk',            label: 'Desk',            category: 'bedroom', w: 130, d: 65,  h3d: 75,  color: '#7c6248' },
  { id: 'wardrobe',        label: 'Wardrobe',        category: 'bedroom', w: 200, d: 60,  h3d: 220, color: '#8b7355' },
  // Kitchen & Laundry
  { id: 'kitchen_counter', label: 'Kitchen Counter', category: 'kitchen', w: 180, d: 60,  h3d: 90,  color: '#94a3b8' },
  { id: 'kitchen_island',  label: 'Kitchen Island',  category: 'kitchen', w: 180, d: 90,  h3d: 90,  color: '#64748b' },
  { id: 'stove',           label: 'Stove',           category: 'kitchen', w: 60,  d: 60,  h3d: 90,  color: '#64748b' },
  { id: 'fridge',          label: 'Fridge',          category: 'kitchen', w: 70,  d: 70,  h3d: 185, color: '#cbd5e1' },
  { id: 'fridge_double',   label: 'Double Fridge',   category: 'kitchen', w: 92,  d: 75,  h3d: 185, color: '#cbd5e1' },
  { id: 'dishwasher',      label: 'Dishwasher',      category: 'kitchen', w: 60,  d: 60,  h3d: 85,  color: '#cbd5e1' },
  { id: 'microwave',       label: 'Microwave',       category: 'kitchen', w: 55,  d: 40,  h3d: 35,  color: '#475569' },
  { id: 'washer',          label: 'Washer',          category: 'kitchen', w: 60,  d: 60,  h3d: 85,  color: '#e2e8f0' },
  { id: 'dryer',           label: 'Dryer',           category: 'kitchen', w: 60,  d: 60,  h3d: 85,  color: '#cbd5e1' },
  { id: 'kitchen_sink',    label: 'Kitchen Sink',    category: 'kitchen', w: 120, d: 60,  h3d: 90,  color: '#94a3b8' },
  { id: 'oven',            label: 'Oven Column',     category: 'kitchen', w: 60,  d: 60,  h3d: 210, color: '#64748b' },
  { id: 'upper_cabinet',   label: 'Wall Cabinet',    category: 'kitchen', w: 120, d: 35,  h3d: 70,  color: '#cbd5e1' },
  // Bath
  { id: 'bathtub',         label: 'Bathtub',         category: 'bath',    w: 75,  d: 175, h3d: 55,  color: '#cce8f4' },
  { id: 'shower',          label: 'Shower',          category: 'bath',    w: 90,  d: 90,  h3d: 210, color: '#bae6fd' },
  { id: 'toilet',          label: 'Toilet',          category: 'bath',    w: 40,  d: 65,  h3d: 40,  color: '#e8e8e8' },
  { id: 'bidet',           label: 'Bidet',           category: 'bath',    w: 40,  d: 60,  h3d: 40,  color: '#e8e8e8' },
  { id: 'sink',            label: 'Sink',            category: 'bath',    w: 55,  d: 45,  h3d: 85,  color: '#e8e8e8' },
  // Outdoor & Garage
  { id: 'pool',            label: 'Pool',            category: 'outdoor', w: 360, d: 220, h3d: 6,   color: '#0ea5e9' },
  { id: 'tree',            label: 'Tree',            category: 'outdoor', w: 120, d: 120, h3d: 240, color: '#22c55e' },
  { id: 'car',             label: 'Car',             category: 'outdoor', w: 190, d: 420, h3d: 145, color: '#3b82f6' },
  { id: 'grill',           label: 'BBQ Grill',       category: 'outdoor', w: 120, d: 60,  h3d: 100, color: '#334155' },
  // Decor & Architecture
  { id: 'stairs',          label: 'Stairs',          category: 'decor',   w: 100, d: 200, h3d: 0,   color: '#999999' },
  { id: 'plant',           label: 'Plant',           category: 'decor',   w: 45,  d: 45,  h3d: 100, color: '#3a7d44' },
  { id: 'rug',             label: 'Rug',             category: 'decor',   w: 200, d: 140, h3d: 2,   color: '#9b59b6' },
  { id: 'rug_round',       label: 'Round Rug',       category: 'decor',   w: 160, d: 160, h3d: 2,   color: '#c084fc' },
  // Floor area tied to an occupancy/presence binary_sensor (entity_id); lights up while the sensor is on
  { id: 'presence_zone',   label: 'Presence Zone',   category: 'decor',   w: 200, d: 200, h3d: 0,   color: '#22c55e' },
  { id: 'custom',          label: 'Custom',          category: 'decor',   w: 100, d: 100, h3d: 80,  color: '#607d8b' },
];

// Physical Dimensions (in centimeters)
export const DIMENSIONS = {
  WALL_HEIGHT: 260,
  WALL_THICKNESS: 15, // standard internal wall
  FLOOR_THICKNESS: 20,

  // Default sizes if not specified in config
  DOOR_HEIGHT: 210,
  DOOR_WIDTH: 90,
  DOOR_FRAME_THICKNESS: 5,
  DOOR_DEPTH: 4,

  // Window configuration
  WINDOW_HEIGHT: 120,
  WINDOW_WIDTH: 150,
  WINDOW_ELEVATION: 90, // Height from floor (cm)
  WINDOW_WIDTH_PERCENTAGE: 60, // Percentage of wall width used by window (optional, 0-100)
  DEFAULT_WALL_LENGTH: 1661, // Fallback for width_percent when wall length unknown

  // Entity sizes
  SWITCH_HEIGHT: 110,
  TV_WALL_MOUNT_HEIGHT: 110, // Bottom edge of a wall-mounted TV (cm)
  UPPER_CABINET_ELEVATION: 145, // Bottom edge of kitchen wall cabinets (cm)
  MICROWAVE_ELEVATION: 90, // Bottom edge of counter-mounted microwave (cm)
  SENSOR_SIZE: 10,
  LIGHT_BULB_SIZE: 15,

  // Default entity positions (relative to room, cm)
  ENTITY_POSITION_DEFAULTS: {
    light: { x: 100, z: 100, height_offset: 0.8 },
    cover: { x: 100, z: 100, height_offset: 0.5 },
    camera: { x: 50, z: 50, height_offset: 0.9 },
    sensor: { x: 150, z: 75, height_offset: 0.5 },
    motion_sensor: { x: 80, z: 80, height_offset: 0.85 },
    door_sensor: { x: 40, z: 20, height_offset: 0.7 },
    switch: { x: 120, z: 20, height_offset: 0.4 },
    climate: { x: 100, z: 100, height_offset: 0.55 },
    ac_wall: { x: 100, z: 20, height_offset: 0.86 },
    ac_portable: { x: 100, z: 80, height_offset: 0.25 },
    media: { x: 100, z: 80, height_offset: 0.45 },
    tv: { x: 100, z: 60, height_offset: 0.45 },
    tv_wall: { x: 100, z: 15, height_offset: 0.55 },
    speaker: { x: 120, z: 80, height_offset: 0.4 },
    speaker_ceiling: { x: 120, z: 120, height_offset: 0.96 },
    fan: { x: 100, z: 100, height_offset: 0.9 },
    fan_ceiling: { x: 100, z: 100, height_offset: 0.95 },
    fan_pedestal: { x: 100, z: 100, height_offset: 0.45 },
    alarm: { x: 60, z: 25, height_offset: 0.55 },
    lock: { x: 60, z: 40, height_offset: 0.45 },
    vacuum: { x: 100, z: 100, height_offset: 0.08 },
    vacuum_dock: { x: 30, z: 15, height_offset: 0.05 },
    projector: { x: 100, z: 100, height_offset: 0.95 },
    plug: { x: 40, z: 8, height_offset: 0.12 },
    access_point: { x: 100, z: 100, height_offset: 0.95 },
    desktop_pc: { x: 100, z: 80, height_offset: 0.38 },
    tablet: { x: 80, z: 30, height_offset: 0.52 },
    person: { x: 120, z: 120, height_offset: 0.4 },
    auto_door: { x: 80, z: 15, height_offset: 0.5 },
    auto_gate: { x: 120, z: 15, height_offset: 0.45 },
    garage_door: { x: 150, z: 15, height_offset: 0.5 },
  },

  // 2D View
  VIEW_2D_PADDING: 10,
  VIEW_2D_EXTERIOR_EXPAND: 100,
  VIEW_2D_ZOOM_MIN: 0.25,
  VIEW_2D_ZOOM_MAX: 5,
  VIEW_2D_ZOOM_SENSITIVITY: 0.001,
  VIEW_2D_PAN_DRAG_THRESHOLD: 4,
  // Aliases for 2D view (keep for compatibility)
  ZOOM_MIN: 0.25,
  ZOOM_MAX: 5,
  ZOOM_SENSITIVITY: 0.001,
  PAN_DRAG_THRESHOLD: 4,
  ROOM_LABEL_OPACITY: 0.6,
  ICON_CENTER_OFFSET: 12,
  LIGHT_GLOW_RADIUS: 80,
  ROOM_CENTER_FALLBACK_OFFSET: 100,

  // UI rendering settings
  LINE_WIDTH_2D: 12,
  LINE_WIDTH_3D: 0.8,
  FONT_SIZE_2D: 20,
  FONT_SIZE_ICONS_2D: 0.9,
  ICON_CIRCLE_RADIUS: 16,

  // 3D Camera configuration
  CAMERA_3D: {
    VIEW_SIZE: 1500,
    NEAR_PLANE: 0.1,
    FAR_PLANE: 8000,
    POSITION: { x: 800, y: 500, z: 1200 },
    TARGET_DEFAULT: { x: 800, y: 0, z: 800 },
    MIN_DISTANCE: 200,
    MAX_DISTANCE: 100000,
    ORBIT_BASE_DISTANCE: 1500,
    COMPASS_FALLBACK_RADIUS: 500,
  },

  // 3D Model configuration
  MODEL_3D: {
    OFFSET: { x: 0, y: 0, z: 0 },
    SCALE: 1.0,
    ELLIPSE_PADDING: 300,
    GROUND_PLANE_SIZE: 3000,
    SHADOW_CAMERA_SIZE: 2000,
    SHADOW_NEAR: 50,
    SHADOW_FAR: 5000,
    INIT_RESIZE_DELAY_MS: 100,
  },

  // 3D Lights
  LIGHTS_3D: {
    AMBIENT_COLOR: 0xffffff,
    AMBIENT_INTENSITY: 0.15,
    HEMI_SKY: 0xffffff,
    HEMI_GROUND: 0x444444,
    HEMI_INTENSITY: 0.2,
    SUN_INTENSITY: 0.3,
    SUN_POSITION: { x: 500, y: 600, z: 500 },
    SUN_DISTANCE: 1500,
    SUN_DEFAULT_ELEVATION: 45,
    SUN_DEFAULT_AZIMUTH: 180,
    ELEVATION_DAY_THRESHOLD: 10,
    ELEVATION_SUNSET_THRESHOLD: -5,
    ELEVATION_NIGHT_VISIBLE: -15,
    SHADOW_MAP_SIZE: 1024,
    SHADOW_BIAS: -0.0002,
    SHADOW_NORMAL_BIAS: 0.08,
  },

  // 3D Entities
  ENTITIES_3D: {
    LIGHT_COLOR: 0xffd27f,
    SPOT_ANGLE_DEFAULT: 30,
    SPOT_DISTANCE: 2500,
    POINT_DISTANCE: 2500,
    STRIP_DISTANCE: 2500,
    STRIP_LENGTH_DEFAULT: 100,
    TUBE_LENGTH_DEFAULT: 120,
    MAX_INTENSITY_BULB: 50000,
    MAX_INTENSITY_SPOT: 120000,
    MAX_INTENSITY_STRIP: 40000,
    EMISSIVE_INTENSITY_FACTOR: 8.0,
    LIGHT_SHADOW_MAP_SIZE: 512,
    CAMERA_BODY: { w: 15, h: 8, d: 10 },
    CAMERA_LENS: { r: 4, h: 5 },
    CAMERA_FOV_DEFAULT: 90,
    CAMERA_FOV_RANGE: 300,
    CAMERA_FOV_RANGE_2D_SCALE: 0.5,
    CAMERA_LED_COLOR: 0x00ff00,
    SENSOR_COLOR_DEFAULT: 0xcccccc,
    SENSOR_COLOR_TEMP: 0xef4444,
    SENSOR_COLOR_MOTION: 0x3b82f6,
    SENSOR_CYLINDER_HEIGHT: 3,
    SENSOR_CYLINDER_SEGMENTS: 24,
    WINDOW_GLASS_OPACITY: 0.3,
    EXTERIOR_TEMP_DEFAULT: 15,
    CLIMATE_GRADIENT_SIZE: 128,
    CLIMATE_GRADIENT_RADII: { inner: 10, outer: 80 },
    WALL_OPACITY_DIM: 0.05,
    WALL_OPACITY_ELEVATION_MAX: 0.75, // Reducción max de opacidad en vista cenital (free view)
    FOCUS_DIM_FACTOR: 0.5,
    ROOM_DIM_OPACITY_2D: 0.35,
    SMOOTH_TRANSITION_FACTOR: 0.10,
    ZOOM_SELECT_ROOM: 1.8,
  },
};

// Visual Settings (colors used in 2D and 3D)
export const COLORS = {
  WALL: 0xffffff,
  FLOOR: 0xeeeeee,
  GROUND: 0x333333,
  WINDOW_GLASS: 0xa5f3fc,
  WINDOW_GLASS_STROKE: "#64748b",
  DOOR_FRAME: "#3f3f46",
  DOOR_LEAF: "#c8a27a",
  DOOR_STROKE: "#5b3a1e",
  DOOR_HANDLE: "#e5e7eb",
  DOOR_THRESHOLD: "rgba(241, 245, 249, 0.75)",
  WINDOW_SILL: "#f0f0f0",
  WINDOW_FRAME: "#333333",
  WALL_2D: "#333333",
  ROOM_LABEL: "#222222",
  ICON_ACTIVE: "#fbbf24",
  ICON_INACTIVE: "#94a3b8",
  ICON_UNAVAILABLE: "#64748b",
  ICON_BG: "#ffffff",
  ROOM_DIM: 0x555555,
  CLIMATE_EXTERIOR_DEFAULT: "#777777",
  CLIMATE_MISSING: "#555555",
  FOCUS_DIM_BASE: "#888888",
  BLACK: 0x000000,
  CAMERA_LENS_DARK: 0x111111,
  OPENING_OPEN: "#f59e0b",
  OPENING_LOCKED: "#22c55e",
  OPENING_CLOSED: "#64748b",
};

// Theme colors (dark/light mode)
export const THEME = {
  DARK: {
    BACKGROUND: 0x131c2e,
    GROUND: 0x1b263b,
    WALL: 0x64748b,
    LINES: 0x475569,
  },
  LIGHT: {
    BACKGROUND: 0xe8eef5,
    GROUND: 0xdbe4ee,
    WALL: 0xffffff,
    LINES: 0xcbd5e1,
  },
};

// Compass UI
export const COMPASS = {
  SIZE: 52,
  BOTTOM: 12,
  LEFT: 12,
  SVG_SIZE: 40,
  VIEWBOX: 40,
  N_NEEDLE_FILL: "#94c5ff",
  CARDINAL_HOVER: "#fff",
  BG_GRADIENT: ["#2a2a2a", "#1a1a1a", "#0d0d0d"],
  INNER_FILL: "#0f0f0f",
};

// STRINGS removed — all UI strings now in src/i18n/{en,es}.js via t() function.
