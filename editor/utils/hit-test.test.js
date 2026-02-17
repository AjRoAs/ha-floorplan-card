import { describe, it, expect } from 'vitest';
import { hitEntity, hitDoor, hitWindow, hitRoom, hitAny } from './hit-test.js';

describe('hitEntity', () => {
  const rooms = [
    { id: 'living', points: [[0, 0], [400, 0], [400, 300], [0, 300]] },
    { id: 'kitchen', points: [[400, 0], [700, 0], [700, 300], [400, 300]] }
  ];

  const entities = [
    { entity_id: 'light.living', room: 'living', x: 100, z: 100 },
    { entity_id: 'sensor.kitchen', room: 'kitchen', x: 50, z: 150 },
    { entity_id: 'light.living2', room: 'living', x: 200, z: 200 }
  ];

  it('should detect entity hit within radius', () => {
    const hit = hitEntity(entities, rooms, { x: 100, y: 100 }); // Absolute coords: living min (0,0) + entity (100,100)
    expect(hit).not.toBeNull();
    expect(hit.type).toBe('entity');
    expect(hit.id).toBe('light.living');
  });

  it('should detect entity in second room', () => {
    const hit = hitEntity(entities, rooms, { x: 450, y: 150 }); // kitchen min (400,0) + entity (50,150)
    expect(hit).not.toBeNull();
    expect(hit.type).toBe('entity');
    expect(hit.id).toBe('sensor.kitchen');
  });

  it('should return null when outside hit radius', () => {
    const hit = hitEntity(entities, rooms, { x: 130, y: 100 }); // >12 units from nearest entity
    expect(hit).toBeNull();
  });

  it('should return last entity when multiple overlap', () => {
    // Add overlapping entity
    const overlapping = [
      ...entities,
      { entity_id: 'light.overlap', room: 'living', x: 100, z: 100 }
    ];
    const hit = hitEntity(overlapping, rooms, { x: 100, y: 100 });
    expect(hit.id).toBe('light.overlap'); // Last in array
  });

  it('should handle empty entities array', () => {
    const hit = hitEntity([], rooms, { x: 100, y: 100 });
    expect(hit).toBeNull();
  });

  it('should handle entity with non-existent room', () => {
    const invalidEntities = [{ entity_id: 'light.orphan', room: 'nonexistent', x: 100, z: 100 }];
    const hit = hitEntity(invalidEntities, rooms, { x: 100, y: 100 });
    expect(hit).toBeNull(); // Should skip entity with missing room
  });

  it('should handle negative room coordinates', () => {
    const negRooms = [{ id: 'neg', points: [[-100, -100], [100, -100], [100, 100], [-100, 100]] }];
    const negEntities = [{ entity_id: 'light.neg', room: 'neg', x: 50, z: 50 }];
    const hit = hitEntity(negEntities, negRooms, { x: -50, y: -50 }); // -100 (room min) + 50 (entity)
    expect(hit).not.toBeNull();
    expect(hit.id).toBe('light.neg');
  });

  it('should return entity with correct index', () => {
    const hit = hitEntity(entities, rooms, { x: 200, y: 200 });
    expect(hit.index).toBe(2); // Third entity (0-indexed)
  });

  it('should handle point exactly on entity center', () => {
    const hit = hitEntity(entities, rooms, { x: 100, y: 100 });
    expect(hit).not.toBeNull();
    expect(hit.id).toBe('light.living');
  });

  it('should handle point at edge of hit radius', () => {
    const hit = hitEntity(entities, rooms, { x: 112, y: 100 }); // Exactly 12 units away
    expect(hit).not.toBeNull();
  });
});

describe('hitDoor', () => {
  const doors = [
    { x: 200, z: 0, w: 90, rot: 0 },
    { x: 400, z: 150, w: 90, rot: 90 },
    { x: 100, z: 300, w: 120, rot: 0 }
  ];

  it('should detect hit on horizontal door', () => {
    const hit = hitDoor(doors, { x: 200, y: 0 });
    expect(hit).not.toBeNull();
    expect(hit.type).toBe('door');
    expect(hit.index).toBe(0);
  });

  it('should detect hit on vertical door', () => {
    const hit = hitDoor(doors, { x: 400, y: 150 });
    expect(hit).not.toBeNull();
    expect(hit.type).toBe('door');
    expect(hit.index).toBe(1);
  });

  it('should return null when outside door bounds', () => {
    const hit = hitDoor(doors, { x: 300, y: 150 });
    expect(hit).toBeNull();
  });

  it('should handle door with custom width', () => {
    const hit = hitDoor(doors, { x: 100, y: 300 });
    expect(hit).not.toBeNull();
    expect(hit.index).toBe(2); // Door with w: 120
  });

  it('should return last door when multiple overlap', () => {
    const overlapping = [
      ...doors,
      { x: 200, z: 0, w: 90, rot: 0 }
    ];
    const hit = hitDoor(overlapping, { x: 200, y: 0 });
    expect(hit.index).toBe(3); // Last in array
  });

  it('should handle empty doors array', () => {
    const hit = hitDoor([], { x: 200, y: 0 });
    expect(hit).toBeNull();
  });

  it('should handle door without explicit rotation (default 0)', () => {
    const defaultDoors = [{ x: 200, z: 0, w: 90 }];
    const hit = hitDoor(defaultDoors, { x: 200, y: 0 });
    expect(hit).not.toBeNull();
  });

  it('should handle door without explicit width (default 90)', () => {
    const defaultDoors = [{ x: 200, z: 0, rot: 0 }];
    const hit = hitDoor(defaultDoors, { x: 200, y: 0 });
    expect(hit).not.toBeNull();
  });

  it('should handle negative coordinates', () => {
    const negDoors = [{ x: -100, z: -100, w: 90, rot: 0 }];
    const hit = hitDoor(negDoors, { x: -100, y: -100 });
    expect(hit).not.toBeNull();
  });

  it('should handle rotated door hit detection', () => {
    // Door at 45 degrees
    const rotatedDoors = [{ x: 100, z: 100, w: 100, rot: 45 }];
    const hit = hitDoor(rotatedDoors, { x: 100, y: 100 });
    expect(hit).not.toBeNull();
  });
});

describe('hitWindow', () => {
  const windows = [
    { x: 200, z: 0, w: 150, rot: 0 },
    { x: 400, z: 150, w: 150, rot: 90 },
    { x: 100, z: 300, w: 200, rot: 0 }
  ];

  it('should detect hit on horizontal window', () => {
    const hit = hitWindow(windows, { x: 200, y: 0 });
    expect(hit).not.toBeNull();
    expect(hit.type).toBe('window');
    expect(hit.index).toBe(0);
  });

  it('should detect hit on vertical window', () => {
    const hit = hitWindow(windows, { x: 400, y: 150 });
    expect(hit).not.toBeNull();
    expect(hit.type).toBe('window');
    expect(hit.index).toBe(1);
  });

  it('should return null when outside window bounds', () => {
    const hit = hitWindow(windows, { x: 300, y: 150 });
    expect(hit).toBeNull();
  });

  it('should handle window with custom width', () => {
    const hit = hitWindow(windows, { x: 100, y: 300 });
    expect(hit).not.toBeNull();
    expect(hit.index).toBe(2); // Window with w: 200
  });

  it('should return last window when multiple overlap', () => {
    const overlapping = [
      ...windows,
      { x: 200, z: 0, w: 150, rot: 0 }
    ];
    const hit = hitWindow(overlapping, { x: 200, y: 0 });
    expect(hit.index).toBe(3); // Last in array
  });

  it('should handle empty windows array', () => {
    const hit = hitWindow([], { x: 200, y: 0 });
    expect(hit).toBeNull();
  });

  it('should handle window without explicit rotation (default 0)', () => {
    const defaultWindows = [{ x: 200, z: 0, w: 150 }];
    const hit = hitWindow(defaultWindows, { x: 200, y: 0 });
    expect(hit).not.toBeNull();
  });

  it('should handle window without explicit width (default 150)', () => {
    const defaultWindows = [{ x: 200, z: 0, rot: 0 }];
    const hit = hitWindow(defaultWindows, { x: 200, y: 0 });
    expect(hit).not.toBeNull();
  });

  it('should handle negative coordinates', () => {
    const negWindows = [{ x: -100, z: -100, w: 150, rot: 0 }];
    const hit = hitWindow(negWindows, { x: -100, y: -100 });
    expect(hit).not.toBeNull();
  });

  it('should handle rotated window hit detection', () => {
    const rotatedWindows = [{ x: 100, z: 100, w: 150, rot: 45 }];
    const hit = hitWindow(rotatedWindows, { x: 100, y: 100 });
    expect(hit).not.toBeNull();
  });
});

describe('hitRoom', () => {
  const rooms = [
    { id: 'living', points: [[0, 0], [400, 0], [400, 300], [0, 300]] },
    { id: 'kitchen', points: [[400, 0], [700, 0], [700, 300], [400, 300]] }
  ];

  it('should detect hit inside room', () => {
    const hit = hitRoom(rooms, { x: 200, y: 150 });
    expect(hit).not.toBeNull();
    expect(hit.type).toBe('room');
    expect(hit.id).toBe('living');
  });

  it('should detect hit in second room', () => {
    const hit = hitRoom(rooms, { x: 550, y: 150 });
    expect(hit).not.toBeNull();
    expect(hit.id).toBe('kitchen');
  });

  it('should return null when outside all rooms', () => {
    const hit = hitRoom(rooms, { x: -50, y: 150 });
    expect(hit).toBeNull();
  });

  it('should return first matching room for overlapping rooms', () => {
    const overlapping = [
      { id: 'room1', points: [[0, 0], [200, 0], [200, 200], [0, 200]] },
      { id: 'room2', points: [[100, 100], [300, 100], [300, 300], [100, 300]] }
    ];
    const hit = hitRoom(overlapping, { x: 150, y: 150 });
    expect(hit.id).toBe('room1'); // First in array
  });

  it('should handle empty rooms array', () => {
    const hit = hitRoom([], { x: 200, y: 150 });
    expect(hit).toBeNull();
  });

  it('should handle negative coordinates', () => {
    const negRooms = [{ id: 'neg', points: [[-100, -100], [100, -100], [100, 100], [-100, 100]] }];
    const hit = hitRoom(negRooms, { x: 0, y: 0 });
    expect(hit).not.toBeNull();
    expect(hit.id).toBe('neg');
  });

  it('should handle non-rectangular rooms', () => {
    const triangle = [{ id: 'triangle', points: [[0, 0], [100, 0], [50, 100]] }];
    const hit = hitRoom(triangle, { x: 50, y: 30 });
    expect(hit).not.toBeNull();
    expect(hit.id).toBe('triangle');
  });
});

describe('hitAny', () => {
  const config = {
    rooms: [
      { id: 'living', points: [[0, 0], [400, 0], [400, 300], [0, 300]] }
    ],
    doors: [
      { x: 200, z: 0, w: 90, rot: 0 }
    ],
    windows: [
      { x: 100, z: 300, w: 150, rot: 0 }
    ],
    entities: [
      { entity_id: 'light.living', room: 'living', x: 50, z: 50 }
    ]
  };

  it('should prioritize entity over other elements', () => {
    const hit = hitAny(config, { x: 50, y: 50 });
    expect(hit.type).toBe('entity');
    expect(hit.id).toBe('light.living');
  });

  it('should prioritize door over window and room', () => {
    const hit = hitAny(config, { x: 200, y: 0 });
    expect(hit.type).toBe('door');
  });

  it('should prioritize window over room', () => {
    const hit = hitAny(config, { x: 100, y: 300 });
    expect(hit.type).toBe('window');
  });

  it('should detect room when no other elements hit', () => {
    const hit = hitAny(config, { x: 300, y: 150 });
    expect(hit.type).toBe('room');
    expect(hit.id).toBe('living');
  });

  it('should return null when nothing is hit', () => {
    const hit = hitAny(config, { x: -50, y: 150 });
    expect(hit).toBeNull();
  });

  it('should handle empty config', () => {
    const emptyConfig = { rooms: [], doors: [], windows: [], entities: [] };
    const hit = hitAny(emptyConfig, { x: 200, y: 150 });
    expect(hit).toBeNull();
  });

  it('should maintain priority order: entity > door > window > room', () => {
    // Create overlapping elements
    const overlapping = {
      rooms: [{ id: 'room', points: [[0, 0], [100, 0], [100, 100], [0, 100]] }],
      windows: [{ x: 50, z: 50, w: 80, rot: 0 }],
      doors: [{ x: 50, z: 50, w: 80, rot: 0 }],
      entities: [{ entity_id: 'light.test', room: 'room', x: 50, z: 50 }]
    };

    const hit = hitAny(overlapping, { x: 50, y: 50 });
    expect(hit.type).toBe('entity'); // Highest priority
  });

  it('should skip entity priority if entities array is empty', () => {
    const noEntities = { ...config, entities: [] };
    const hit = hitAny(noEntities, { x: 200, y: 0 });
    expect(hit.type).toBe('door'); // Next priority
  });

  it('should handle partial config (missing arrays)', () => {
    const partial = {
      rooms: [{ id: 'room', points: [[0, 0], [100, 0], [100, 100], [0, 100]] }],
      doors: [],
      windows: [],
      entities: []
    };
    const hit = hitAny(partial, { x: 50, y: 50 });
    expect(hit.type).toBe('room');
  });
});
