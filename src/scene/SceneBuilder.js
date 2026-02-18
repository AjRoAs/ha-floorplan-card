/**
 * SceneBuilder — Constructs 3D floorplan geometry (rooms, walls, entities, windows, doors).
 *
 * Extracted from FloorplanView3D.buildFloorplan() to reduce file size.
 * All functions receive the view instance to access shared state.
 */

import * as THREE from 'three';
import { getProjectedDist } from '../utils/helpers.js';
import { DIMENSIONS, COLORS, THEME } from '../constants.js';
import { resolveWindowConfig, getItemEntities } from '../utils/configResolver.js';
import { getCameraDirection } from '../utils/cameraDirection.js';
import { resolveEntityWorldPosition, isDoorOpen, resolveCameraFOV } from '../utils/floorplanLogic.js';

/**
 * Build the full 3D floorplan: rooms, walls, entities, windows, and doors.
 * Supports single-floor (current config) and multi-floor stacked rendering.
 *
 * @param {object} view - FloorplanView3D instance
 */
export function buildFloorplan(view) {
  if (!view.config || !view.scene) return;

  if (view.showAllFloors && view.allFloors?.length > 1) {
    _buildMultiFloor(view);
  } else {
    _buildSingleFloor(view, view.config, 0, 1.0);
  }

  view.updateLightsState();
  view.updateLayerVisuals();
}

function _buildSingleFloor(view, floorConfig, yOffset, opacity) {
  const WALL_HEIGHT = DIMENSIONS.WALL_HEIGHT;
  const WALL_THICKNESS = DIMENSIONS.WALL_THICKNESS;
  const FLOOR_THICKNESS = DIMENSIONS.FLOOR_THICKNESS;

  (floorConfig.rooms || []).forEach(room => {
    _buildRoom(view, room, WALL_HEIGHT, WALL_THICKNESS, FLOOR_THICKNESS, yOffset, floorConfig, opacity);
  });

  _buildEntities(view, WALL_HEIGHT, floorConfig, yOffset);
  _buildWindows(view, WALL_THICKNESS, floorConfig, yOffset);
  _buildDoors(view, WALL_HEIGHT, WALL_THICKNESS, floorConfig, yOffset, opacity);
}

function _buildMultiFloor(view) {
  const activeIndex = view.activeFloorIndex ?? 0;
  const DIM_OPACITY = DIMENSIONS.ENTITIES_3D.WALL_OPACITY_DIM;

  for (let i = 0; i < view.allFloors.length; i++) {
    const floor = view.allFloors[i];
    const yOffset = floor.elevation ?? 0;
    const isActive = i === activeIndex;
    const opacity = isActive ? 1.0 : 0.3;

    const floorConfig = {
      rooms: floor.rooms || [],
      doors: floor.doors || [],
      windows: floor.windows || [],
      entities: floor.entities || [],
    };

    _buildSingleFloor(view, floorConfig, yOffset, opacity);

    // Build a ceiling slab for non-top floors
    if (i < view.allFloors.length - 1) {
      _buildCeilingSlab(view, floorConfig.rooms, yOffset + (floor.height || DIMENSIONS.WALL_HEIGHT), isActive ? 0.15 : 0.08);
    }
  }
}

function _buildCeilingSlab(view, rooms, yPos, opacity) {
  rooms.forEach(room => {
    if (!room.points?.length) return;
    const shape = new THREE.Shape();
    room.points.forEach((p, i) => i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1]));
    const geom = new THREE.ExtrudeGeometry(shape, { depth: DIMENSIONS.FLOOR_THICKNESS, bevelEnabled: false });
    geom.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x888888, roughness: 0.9, metalness: 0.0,
      transparent: true, opacity, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = yPos;
    mesh.receiveShadow = true;
    mesh.userData = { type: 'ceiling', id: room.id };
    view.modelGroup.add(mesh);
    view.meshes.push(mesh);
  });
}

// ─── Room: Floor + Walls + Edges ────────────────────────────────────────────

function _buildRoom(view, room, WALL_HEIGHT, WALL_THICKNESS, FLOOR_THICKNESS, yOffset = 0, floorConfig = null, opacity = 1.0) {
  const cfg = floorConfig || view.config;
  const shape = new THREE.Shape();
  room.points.forEach((p, i) => i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1]));

  const floorGeom = new THREE.ExtrudeGeometry(shape, { depth: FLOOR_THICKNESS, bevelEnabled: false });
  floorGeom.rotateX(Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: room.color, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide,
    ...(opacity < 1 ? { transparent: true, opacity } : {})
  });
  const floorMesh = new THREE.Mesh(floorGeom, floorMat);
  floorMesh.position.y = yOffset;
  floorMesh.receiveShadow = true;
  floorMesh.userData = { id: room.id, type: 'floor' };
  view.modelGroup.add(floorMesh);
  view.meshes.push(floorMesh);

  const wallColor = view.getThemeColors().wall;

  for (let i = 0; i < room.points.length; i++) {
    if (!room.walls.includes(i)) continue;

    const wallMat = new THREE.MeshStandardMaterial({
      color: wallColor, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide,
      ...(opacity < 1 ? { transparent: true, opacity } : {})
    });
    const a = room.points[i];
    const b = room.points[(i + 1) % room.points.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const angle = Math.atan2(dz, dx);

    const wallShape = new THREE.Shape();
    wallShape.moveTo(0, 0);
    wallShape.lineTo(length, 0);
    wallShape.lineTo(length, WALL_HEIGHT);
    wallShape.lineTo(0, WALL_HEIGHT);
    wallShape.lineTo(0, 0);

    if (cfg.windows) {
      cfg.windows.forEach(win => {
        const d = getProjectedDist(win.x, win.z, a[0], a[1], b[0], b[1]);
        if (d !== null) {
          const resolvedWin = resolveWindowConfig(win, length, WALL_HEIGHT);
          const w = resolvedWin.w;
          const h = resolvedWin.h;
          const y = resolvedWin.y;
          const finalH = (y + h > WALL_HEIGHT) ? (WALL_HEIGHT - y) : h;

          const hole = new THREE.Path();
          hole.moveTo(d - w / 2, y);
          hole.lineTo(d + w / 2, y);
          hole.lineTo(d + w / 2, y + finalH);
          hole.lineTo(d - w / 2, y + finalH);
          hole.lineTo(d - w / 2, y);
          wallShape.holes.push(hole);
        }
      });
    }
    if (cfg.doors) {
      cfg.doors.forEach(door => {
        const d = getProjectedDist(door.x, door.z, a[0], a[1], b[0], b[1]);
        if (d !== null) {
          const w = door.w || DIMENSIONS.DOOR_WIDTH;
          const h = door.h || DIMENSIONS.DOOR_HEIGHT;
          const hole = new THREE.Path();
          hole.moveTo(d - w / 2, 0);
          hole.lineTo(d + w / 2, 0);
          hole.lineTo(d + w / 2, h);
          hole.lineTo(d - w / 2, h);
          hole.lineTo(d - w / 2, 0);
          wallShape.holes.push(hole);
        }
      });
    }

    const wallGeom = new THREE.ExtrudeGeometry(wallShape, { depth: WALL_THICKNESS, bevelEnabled: false });
    wallGeom.translate(0, 0, -WALL_THICKNESS / 2);
    const wallMesh = new THREE.Mesh(wallGeom, wallMat);
    wallMesh.position.set(a[0], yOffset, a[1]);
    wallMesh.rotation.y = -angle;
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    wallMesh.userData = { id: room.id, type: 'wall' };
    view.modelGroup.add(wallMesh);
    view.meshes.push(wallMesh);
  }

  const edges = new THREE.EdgesGeometry(floorGeom);
  const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
    color: view.getThemeColors().lines,
    linewidth: DIMENSIONS.LINE_WIDTH_3D,
    ...(opacity < 1 ? { transparent: true, opacity } : {})
  }));
  line.position.y = yOffset + 0.02;
  view.modelGroup.add(line);
  view.meshes.push(line);
}

// ─── Entities: Lights, Cameras, Sensors ─────────────────────────────────────

function _buildEntities(view, WALL_HEIGHT, floorConfig = null, yOffset = 0) {
  const entities = (floorConfig || view.config).entities || [];
  entities.forEach(ent => {
    const pos = resolveEntityWorldPosition(ent, view._roomMap);
    if (!pos.valid) return;
    const { resolvedEnt, x, z } = pos;

    if (resolvedEnt.type === 'light') {
      _buildLight(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else if (resolvedEnt.type === 'camera') {
      _buildCamera(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else if (resolvedEnt.type === 'sensor') {
      _buildSensor(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    }
  });
}

function _buildLight(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset = 0) {
  let hRatio = 0.8;
  if (resolvedEnt.light_type === 'spot') hRatio = 0.98;
  if (resolvedEnt.light_type === 'strip') hRatio = 0.95;
  if (typeof resolvedEnt.height_offset === 'number') hRatio = resolvedEnt.height_offset;

  const y = yOffset + hRatio * WALL_HEIGHT;
  let light, mesh, bulbMesh;

  if (resolvedEnt.light_type === 'spot') {
    light = new THREE.SpotLight(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR, 0);
    light.position.set(x, y, z);

    const angleDeg = resolvedEnt.fov ?? resolvedEnt.angle ?? DIMENSIONS.ENTITIES_3D.SPOT_ANGLE_DEFAULT;
    light.angle = angleDeg * (Math.PI / 180);
    light.penumbra = 0.4;
    light.decay = 2;
    light.distance = DIMENSIONS.ENTITIES_3D.SPOT_DISTANCE;

    const tx = x + (resolvedEnt.target_offset ? (resolvedEnt.target_offset.x || 0) : 0);
    const tz = z + (resolvedEnt.target_offset ? (resolvedEnt.target_offset.z || 0) : 0);

    light.target.position.set(tx, 0, tz);
    view.modelGroup.add(light);
    view.modelGroup.add(light.target);

    const sz = DIMENSIONS.LIGHT_BULB_SIZE;
    const geom = new THREE.ConeGeometry(sz, sz * 0.7, 16);
    const mat = new THREE.MeshStandardMaterial({ color: COLORS.GROUND, roughness: 0.5 });
    const simpleFixture = new THREE.Mesh(geom, mat);
    simpleFixture.position.set(x, y, z);
    simpleFixture.rotation.set(0, 0, 0);
    simpleFixture.lookAt(tx, 0, tz);
    simpleFixture.rotateX(Math.PI / 2);
    view.modelGroup.add(simpleFixture);
    mesh = simpleFixture;

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(sz * 0.8, 16),
      new THREE.MeshStandardMaterial({ color: COLORS.WALL, emissive: COLORS.BLACK })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -(sz * 0.7) / 2 - 0.1;
    simpleFixture.add(lens);
    bulbMesh = lens;

  } else if (resolvedEnt.light_type === 'strip') {
    light = new THREE.PointLight(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR, 0, DIMENSIONS.ENTITIES_3D.STRIP_DISTANCE, 2);
    light.position.set(x, y, z);
    view.modelGroup.add(light);

    const len = resolvedEnt.length ?? DIMENSIONS.ENTITIES_3D.STRIP_LENGTH_DEFAULT;
    const geom = new THREE.BoxGeometry(len, 3, 3);
    const mat = new THREE.MeshStandardMaterial({ color: COLORS.WALL, emissive: COLORS.BLACK });
    const stripMesh = new THREE.Mesh(geom, mat);
    stripMesh.position.set(x, y, z);
    stripMesh.rotation.y = (resolvedEnt.rot || 0) * Math.PI / 180;
    view.modelGroup.add(stripMesh);
    mesh = stripMesh;
    bulbMesh = stripMesh;

  } else {
    light = new THREE.PointLight(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR, 0, DIMENSIONS.ENTITIES_3D.POINT_DISTANCE, 2);
    light.position.set(x, y, z);
    view.modelGroup.add(light);

    const geom = new THREE.SphereGeometry(8, 16, 12);
    const mat = new THREE.MeshStandardMaterial({ color: THEME.DARK.BACKGROUND, emissive: COLORS.BLACK });
    const bMesh = new THREE.Mesh(geom, mat);
    bMesh.position.copy(light.position);
    view.modelGroup.add(bMesh);
    mesh = bMesh;
    bulbMesh = bMesh;
  }

  light.castShadow = true;
  light.shadow.mapSize.width = DIMENSIONS.ENTITIES_3D.LIGHT_SHADOW_MAP_SIZE;
  light.shadow.mapSize.height = DIMENSIONS.ENTITIES_3D.LIGHT_SHADOW_MAP_SIZE;
  light.shadow.bias = DIMENSIONS.LIGHTS_3D.SHADOW_BIAS;

  mesh.userData = { entityId: resolvedEnt.entity_id };
  view.meshes.push(mesh);
  view.lightsMap[resolvedEnt.entity_id] = { light, bulbMesh, mesh, type: resolvedEnt.light_type || 'bulb' };
}

function _buildCamera(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset = 0) {
  let hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.9;
  const y = yOffset + hRatio * WALL_HEIGHT;

  const { targetX, targetZ } = getCameraDirection(resolvedEnt, x, z, { invertX: true, invertZ: true });
  const dx = targetX - x;
  const dz = targetZ - z;

  const camGroup = new THREE.Group();
  camGroup.position.set(x, y, z);
  camGroup.userData = { type: 'camera', entityId: resolvedEnt.entity_id };
  camGroup.rotation.y = Math.atan2(dx, -dz);

  const { fov, range, fovRad } = resolveCameraFOV(resolvedEnt);
  const coneRadius = range * Math.tan(fovRad);
  const coneGeom = new THREE.ConeGeometry(coneRadius, range, 24, 1, false);
  coneGeom.translate(0, -range / 2, 0);

  const gradCanvas = document.createElement('canvas');
  gradCanvas.width = 1;
  gradCanvas.height = 64;
  const gradCtx = gradCanvas.getContext('2d');
  const grad = gradCtx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.12, 'rgba(80,80,80,0.4)');
  grad.addColorStop(0.25, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  gradCtx.fillStyle = grad;
  gradCtx.fillRect(0, 0, 1, 64);
  const alphaTex = new THREE.CanvasTexture(gradCanvas);
  alphaTex.needsUpdate = true;

  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
    alphaMap: alphaTex,
  });
  const fovCone = new THREE.Mesh(coneGeom, coneMat);
  fovCone.userData = { type: 'camera-fov' };
  fovCone.rotation.x = Math.PI / 2;
  camGroup.add(fovCone);

  const b = DIMENSIONS.ENTITIES_3D.CAMERA_BODY;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(b.w, b.h, b.d),
    new THREE.MeshStandardMaterial({ color: THEME.DARK.BACKGROUND })
  );
  camGroup.add(body);

  const l = DIMENSIONS.ENTITIES_3D.CAMERA_LENS;
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(l.r, l.r, l.h, 16),
    new THREE.MeshStandardMaterial({ color: COLORS.CAMERA_LENS_DARK })
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 6;
  camGroup.add(lens);

  const ledS = new THREE.Mesh(
    new THREE.SphereGeometry(1),
    new THREE.MeshBasicMaterial({ color: DIMENSIONS.ENTITIES_3D.CAMERA_LED_COLOR })
  );
  ledS.position.set(5, 2, 5.5);
  camGroup.add(ledS);

  view.modelGroup.add(camGroup);
  view.meshes.push(camGroup);
}

function _buildSensor(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset = 0) {
  let hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.5;
  const y = yOffset + hRatio * WALL_HEIGHT;

  const sGroup = new THREE.Group();
  sGroup.position.set(x, y, z);
  sGroup.userData = { type: 'sensor', entityId: resolvedEnt.entity_id };
  if (typeof resolvedEnt.rot === 'number') sGroup.rotation.y = resolvedEnt.rot * Math.PI / 180;

  const E = DIMENSIONS.ENTITIES_3D;
  let color = E.SENSOR_COLOR_DEFAULT;
  if (resolvedEnt.entity_id.includes('temp')) color = E.SENSOR_COLOR_TEMP;
  if (resolvedEnt.entity_id.includes('motion') || resolvedEnt.entity_id.includes('occupancy')) color = E.SENSOR_COLOR_MOTION;

  const geom = new THREE.CylinderGeometry(DIMENSIONS.SENSOR_SIZE / 2, DIMENSIONS.SENSOR_SIZE / 2, E.SENSOR_CYLINDER_HEIGHT, E.SENSOR_CYLINDER_SEGMENTS);
  geom.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color }));
  sGroup.add(mesh);

  view.modelGroup.add(sGroup);
  view.meshes.push(sGroup);
}

// ─── Windows ────────────────────────────────────────────────────────────────

function _buildWindows(view, WALL_THICKNESS, floorConfig = null, yOffset = 0) {
  const windows = (floorConfig || view.config).windows;
  if (!windows) return;

  windows.forEach(win => {
    const resolvedWin = resolveWindowConfig(win, DIMENSIONS.DEFAULT_WALL_LENGTH, DIMENSIONS.WALL_HEIGHT);
    const width = resolvedWin.w;
    const height = resolvedWin.h;
    const glassThickness = 2;
    const frameDepth = WALL_THICKNESS + 4;
    const frameThick = 5;

    const group = new THREE.Group();

    const y = resolvedWin.y;
    group.position.set(win.x, yOffset + y + height / 2, win.z);
    // Convert rotation from degrees to radians and negate for Three.js coordinate system
    const rotationDegrees = win.rot || 0;
    group.rotation.y = -(rotationDegrees * Math.PI) / 180;

    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, glassThickness),
      new THREE.MeshPhysicalMaterial({
        color: COLORS.WINDOW_GLASS, transparent: true,
        opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
        roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
      })
    );
    pane.castShadow = false;
    pane.receiveShadow = true;
    group.add(pane);

    const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });

    const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), frameMat);
    top.position.y = height / 2 + frameThick / 2;
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    const bot = top.clone();
    bot.position.y = -height / 2 - frameThick / 2;
    group.add(bot);

    const sideGeom = new THREE.BoxGeometry(frameThick, height, frameDepth);
    const left = new THREE.Mesh(sideGeom, frameMat);
    left.position.x = -width / 2 - frameThick / 2;
    left.castShadow = true;
    left.receiveShadow = true;
    group.add(left);

    const right = left.clone();
    right.position.x = width / 2 + frameThick / 2;
    group.add(right);

    view.modelGroup.add(group);
    view.meshes.push(group);
  });
}

// ─── Doors ──────────────────────────────────────────────────────────────────

function _buildDoors(view, WALL_HEIGHT, WALL_THICKNESS, floorConfig = null, yOffset = 0, opacity = 1.0) {
  const doors = (floorConfig || view.config).doors;
  if (!doors) return;

  doors.forEach((door, doorIndex) => {
    const width = door.w || DIMENSIONS.DOOR_WIDTH;
    const height = door.h || DIMENSIONS.DOOR_HEIGHT;
    const depth = DIMENSIONS.DOOR_DEPTH;
    const frameThick = DIMENSIONS.DOOR_FRAME_THICKNESS;
    const frameDepth = WALL_THICKNESS + 2;

    const isRotated = door.rot === 90;
    const offset = typeof door.offset === 'number' ? door.offset : 0;
    const swingOut = door.swing === 'out';

    const isOpen = isDoorOpen(door, view.entities);
    const doorEntities = getItemEntities(door);

    const grp = new THREE.Group();
    grp.position.set(door.x + (isRotated ? 0 : offset), yOffset, door.z + (isRotated ? offset : 0));
    grp.rotation.y = isRotated ? Math.PI / 2 : 0;
    grp.userData = { type: 'door', doorIndex, entities: doorEntities, swing: door.swing };

    const fm = new THREE.MeshStandardMaterial({ color: COLORS.DOOR_FRAME });

    const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), fm);
    top.position.set(0, height + frameThick / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    grp.add(top);

    const p1 = new THREE.Mesh(new THREE.BoxGeometry(frameThick, height, frameDepth), fm);
    p1.position.set(-width / 2 - frameThick / 2, height / 2, 0);
    p1.castShadow = true;
    p1.receiveShadow = true;
    grp.add(p1);

    const p2 = p1.clone();
    p2.position.set(width / 2 + frameThick / 2, height / 2, 0);
    grp.add(p2);

    const pivot = new THREE.Group();
    pivot.position.set(-width / 2, 0, 0);
    pivot.userData = { type: 'door-pivot' };

    const doorM = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshStandardMaterial({ color: COLORS.DOOR_LEAF })
    );
    doorM.position.set(width / 2, height / 2, 0);
    doorM.castShadow = true;
    doorM.receiveShadow = true;
    pivot.add(doorM);

    const openAngle = swingOut ? Math.PI / 2 : -Math.PI / 2;
    const closedAngle = swingOut ? Math.PI / 6 : -Math.PI / 6;
    pivot.rotation.y = isOpen ? openAngle : closedAngle;

    grp.add(pivot);

    view.modelGroup.add(grp);
    view.meshes.push(grp);
  });
}
