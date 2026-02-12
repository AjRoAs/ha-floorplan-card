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
  
  // Entity sizes
  SWITCH_HEIGHT: 110,
  SENSOR_SIZE: 10,
  LIGHT_BULB_SIZE: 15,
  
  // Default entity positions (relative to room, cm)
  // Used as fallback when x/z not specified in config
  ENTITY_POSITION_DEFAULTS: {
    light: { x: 100, z: 100, height_offset: 0.8 },      // Center of room, medium height
    camera: { x: 50, z: 50, height_offset: 0.9 },       // Near corner, high up
    sensor: { x: 150, z: 75, height_offset: 0.5 },      // Mid-room, middle height
    switch: { x: 120, z: 20, height_offset: 0.4 }       // Near wall, standard switch height
  },
  
  // UI rendering settings (scaled to centimeters)
  LINE_WIDTH_2D: 12,        // SVG stroke-width for walls/edges
  LINE_WIDTH_3D: 0.8,       // Three.js LineBasicMaterial linewidth
  FONT_SIZE_2D: 20,         // SVG font-size for room labels
  FONT_SIZE_ICONS_2D: 1.8,  // Scale factor for entity icons
  
  // 3D Camera configuration
  CAMERA_3D: {
    VIEW_SIZE: 1500,        // Orthographic camera half-height in cm units
    NEAR_PLANE: 0.1,        // Near clipping plane (cm)
    FAR_PLANE: 8000,        // Far clipping plane (cm)
    POSITION: { x: 800, y: 500, z: 1200 },  // Default camera position (cm)
    MIN_DISTANCE: 200,      // OrbitControls minimum distance from target
    MAX_DISTANCE: 100000    // OrbitControls maximum distance from target
  },
  
  // 3D Model configuration
  MODEL_3D: {
    OFFSET: { x: 0, y: 0, z: 0 },  // Global offset for entire model (cm)
    SCALE: 1.0                      // Global scale multiplier
  }
};

// Visual Settings
export const COLORS = {
  WALL: 0xffffff,
  FLOOR: 0xeeeeee,
  GROUND: 0x333333,
  WINDOW_GLASS: 0xa5f3fc,
  DOOR_FRAME: 0x5a3b1d,
  DOOR_LEAF: 0x8b5a2b
};
