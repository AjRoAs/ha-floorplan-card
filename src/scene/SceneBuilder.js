/**
 * SceneBuilder — Constructs 3D floorplan geometry (rooms, walls, entities, windows, doors).
 *
 * Extracted from FloorplanView3D.buildFloorplan() to reduce file size.
 * All functions receive the view instance to access shared state.
 */

import * as THREE from 'three';
import { getProjectedDist } from '../utils/helpers.js';
import { DIMENSIONS, COLORS, THEME, AESTHETIC_TYPES } from '../constants.js';
import { resolveWindowConfig, getItemEntities } from '../utils/configResolver.js';
import { getCameraDirection } from '../utils/cameraDirection.js';
import { resolveEntityWorldPosition, isDoorOpen, resolveCameraFOV } from '../utils/floorplanLogic.js';

// Cached camera FOV gradient texture (identical for all cameras)
let _cachedFovGradientTexture = null;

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

  // Shared wall material for full-opacity walls (reused across all rooms in this floor)
  const sharedWallMat = opacity >= 1.0
    ? new THREE.MeshStandardMaterial({ color: view.getThemeColors().wall, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide })
    : null;

  (floorConfig.rooms || []).forEach(room => {
    _buildRoom(view, room, WALL_HEIGHT, WALL_THICKNESS, FLOOR_THICKNESS, yOffset, floorConfig, opacity, sharedWallMat);
  });

  _buildEntities(view, WALL_HEIGHT, floorConfig, yOffset);
  _buildWindows(view, WALL_THICKNESS, floorConfig, yOffset);
  _buildDoors(view, WALL_HEIGHT, WALL_THICKNESS, floorConfig, yOffset, opacity);
  _buildAesthetics(view, floorConfig, yOffset);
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
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { type: 'ceiling', id: room.id };
    view.modelGroup.add(mesh);
    view.meshes.push(mesh);
  });
}

// ─── Room: Floor + Walls + Edges ────────────────────────────────────────────

function _buildRoom(view, room, WALL_HEIGHT, WALL_THICKNESS, FLOOR_THICKNESS, yOffset = 0, floorConfig = null, opacity = 1.0, sharedWallMat = null) {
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

   for (let i = 0; i < room.points.length; i++) {
     if (!room.walls.includes(i)) continue;

     const wallMat = sharedWallMat || new THREE.MeshStandardMaterial({
       color: view.getThemeColors().wall, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide,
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
    } else if (resolvedEnt.type === 'climate') {
      _buildClimate(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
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
    simpleFixture.castShadow = true;
    simpleFixture.receiveShadow = true;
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
    stripMesh.castShadow = true;
    stripMesh.receiveShadow = true;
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
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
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

   if (!_cachedFovGradientTexture) {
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
     _cachedFovGradientTexture = new THREE.CanvasTexture(gradCanvas);
     _cachedFovGradientTexture.needsUpdate = true;
   }
   const alphaTex = _cachedFovGradientTexture;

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
  body.castShadow = true;
  body.receiveShadow = true;
  camGroup.add(body);

  const l = DIMENSIONS.ENTITIES_3D.CAMERA_LENS;
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(l.r, l.r, l.h, 16),
    new THREE.MeshStandardMaterial({ color: COLORS.CAMERA_LENS_DARK })
  );
  lens.castShadow = true;
  lens.receiveShadow = true;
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
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  sGroup.add(mesh);

  view.modelGroup.add(sGroup);
  view.meshes.push(sGroup);
}

function _buildClimate(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset = 0) {
  const hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.55;
  const y = yOffset + hRatio * WALL_HEIGHT;

  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.userData = { type: 'climate', entityId: resolvedEnt.entity_id };
  if (typeof resolvedEnt.rot === 'number') grp.rotation.y = resolvedEnt.rot * Math.PI / 180;

  // Wall-mount panel
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(22, 30, 4),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 })
  );
  panel.castShadow = true;
  panel.receiveShadow = true;
  panel.userData = { type: 'climate-panel' };
  grp.add(panel);

  // Dial circle — color updated at runtime based on HA state
  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(8, 8, 2, 24),
    new THREE.MeshStandardMaterial({ color: 0x607d8b, roughness: 0.3 })
  );
  dial.castShadow = true;
  dial.receiveShadow = true;
  dial.rotation.x = Math.PI / 2;
  dial.position.z = 3;
  dial.userData = { type: 'climate-dial' };
  grp.add(dial);

  view.modelGroup.add(grp);
  view.meshes.push(grp);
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

    // Dispatch window geometry by type
    const winType = resolvedWin.window_type || 'standard';
    switch (winType) {
      case 'sliding':        _buildWindowSliding(group, width, height, glassThickness, frameThick, frameDepth); break;
      case 'picture':        _buildWindowPicture(group, width, height, glassThickness, frameThick, frameDepth); break;
      case 'picture-double': _buildWindowPictureDouble(group, width, height, glassThickness, frameThick, frameDepth); break;
      case 'picture-triple': _buildWindowPictureTriple(group, width, height, glassThickness, frameThick, frameDepth); break;
      case 'french':         _buildWindowFrench(group, width, height, glassThickness, frameThick, frameDepth); break;
      case 'full-wall':      _buildWindowFullWall(group, width, height, glassThickness, frameThick, frameDepth); break;
      case 'casement':       _buildWindowCasement(group, width, height, glassThickness, frameThick, frameDepth); break;
      case 'custom':         _buildWindowCustom(group, width, height, glassThickness); break;
      default:               _buildWindowStandard(group, width, height, glassThickness, frameThick, frameDepth); break;
    }

    view.modelGroup.add(group);
    view.meshes.push(group);
  });
}

// ─── Window type builders (3D) ───────────────────────────────────────────────

/** Standard window — glass pane + 4 frame pieces (identical to previous inline code) */
function _buildWindowStandard(group, width, height, glassThickness, frameThick, frameDepth) {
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
}

/** Sliding window — two glass panes side by side + center mullion */
function _buildWindowSliding(group, width, height, glassThickness, frameThick, frameDepth) {
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.WINDOW_GLASS, transparent: true,
    opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
    roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });
  const halfW = width / 2;
  const mullionW = 3;

  // Left pane
  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(halfW - mullionW / 2, height, glassThickness), glassMat);
  leftPane.position.x = -halfW / 2;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  // Right pane (offset slightly in Z for overlap effect)
  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(halfW - mullionW / 2, height, glassThickness), glassMat);
  rightPane.position.x = halfW / 2;
  rightPane.position.z = glassThickness;
  rightPane.receiveShadow = true;
  group.add(rightPane);

  // Center mullion
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  mullion.castShadow = true;
  mullion.receiveShadow = true;
  group.add(mullion);

  // Outer frame (4 pieces)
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
}

/** Picture window — single glass pane, thicker outer frame */
function _buildWindowPicture(group, width, height, glassThickness, frameThick, frameDepth) {
  const thickFrame = frameThick * 1.5;

  const pane = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, glassThickness),
    new THREE.MeshPhysicalMaterial({
      color: COLORS.WINDOW_GLASS, transparent: true,
      opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
      roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
    })
  );
  pane.receiveShadow = true;
  group.add(pane);

  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });

  const top = new THREE.Mesh(new THREE.BoxGeometry(width + thickFrame * 2, thickFrame, frameDepth), frameMat);
  top.position.y = height / 2 + thickFrame / 2;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const bot = top.clone();
  bot.position.y = -height / 2 - thickFrame / 2;
  group.add(bot);

  const sideGeom = new THREE.BoxGeometry(thickFrame, height, frameDepth);
  const left = new THREE.Mesh(sideGeom, frameMat);
  left.position.x = -width / 2 - thickFrame / 2;
  left.castShadow = true;
  left.receiveShadow = true;
  group.add(left);

  const right = left.clone();
  right.position.x = width / 2 + thickFrame / 2;
  group.add(right);
}

/** Picture-double — two glass panes + central vertical mullion */
function _buildWindowPictureDouble(group, width, height, glassThickness, frameThick, frameDepth) {
  const thickFrame = frameThick * 1.5;
  const mullionW = 4;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.WINDOW_GLASS, transparent: true,
    opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
    roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });

  // Left pane
  const halfW = (width - mullionW) / 2;
  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, glassThickness), glassMat);
  leftPane.position.x = -(halfW + mullionW) / 2;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  // Right pane
  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, glassThickness), glassMat);
  rightPane.position.x = (halfW + mullionW) / 2;
  rightPane.receiveShadow = true;
  group.add(rightPane);

  // Center mullion
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  mullion.castShadow = true;
  mullion.receiveShadow = true;
  group.add(mullion);

  // Outer frame
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + thickFrame * 2, thickFrame, frameDepth), frameMat);
  top.position.y = height / 2 + thickFrame / 2;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const bot = top.clone();
  bot.position.y = -height / 2 - thickFrame / 2;
  group.add(bot);

  const sideGeom = new THREE.BoxGeometry(thickFrame, height, frameDepth);
  const left = new THREE.Mesh(sideGeom, frameMat);
  left.position.x = -width / 2 - thickFrame / 2;
  left.castShadow = true;
  left.receiveShadow = true;
  group.add(left);

  const right = left.clone();
  right.position.x = width / 2 + thickFrame / 2;
  group.add(right);
}

/** Picture-triple — three glass panes + two vertical mullions */
function _buildWindowPictureTriple(group, width, height, glassThickness, frameThick, frameDepth) {
  const thickFrame = frameThick * 1.5;
  const mullionW = 4;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.WINDOW_GLASS, transparent: true,
    opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
    roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });

  const paneW = (width - mullionW * 2) / 3;

  // Left pane
  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(paneW, height, glassThickness), glassMat);
  leftPane.position.x = -paneW - mullionW;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  // Center pane
  const centerPane = new THREE.Mesh(new THREE.BoxGeometry(paneW, height, glassThickness), glassMat);
  centerPane.receiveShadow = true;
  group.add(centerPane);

  // Right pane
  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(paneW, height, glassThickness), glassMat);
  rightPane.position.x = paneW + mullionW;
  rightPane.receiveShadow = true;
  group.add(rightPane);

  // Mullion 1
  const m1 = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  m1.position.x = -(paneW / 2 + mullionW / 2);
  m1.castShadow = true;
  m1.receiveShadow = true;
  group.add(m1);

  // Mullion 2
  const m2 = m1.clone();
  m2.position.x = paneW / 2 + mullionW / 2;
  group.add(m2);

  // Outer frame
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + thickFrame * 2, thickFrame, frameDepth), frameMat);
  top.position.y = height / 2 + thickFrame / 2;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const bot = top.clone();
  bot.position.y = -height / 2 - thickFrame / 2;
  group.add(bot);

  const sideGeom = new THREE.BoxGeometry(thickFrame, height, frameDepth);
  const left = new THREE.Mesh(sideGeom, frameMat);
  left.position.x = -width / 2 - thickFrame / 2;
  left.castShadow = true;
  left.receiveShadow = true;
  group.add(left);

  const right = left.clone();
  right.position.x = width / 2 + thickFrame / 2;
  group.add(right);
}

/** French window — two panes (like double) + thicker bottom rail */
function _buildWindowFrench(group, width, height, glassThickness, frameThick, frameDepth) {
  const mullionW = 4;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.WINDOW_GLASS, transparent: true,
    opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
    roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });

  // Two glass panes
  const halfW = (width - mullionW) / 2;
  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, glassThickness), glassMat);
  leftPane.position.x = -(halfW + mullionW) / 2;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, glassThickness), glassMat);
  rightPane.position.x = (halfW + mullionW) / 2;
  rightPane.receiveShadow = true;
  group.add(rightPane);

  // Center mullion
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  mullion.castShadow = true;
  mullion.receiveShadow = true;
  group.add(mullion);

  // Top frame
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), frameMat);
  top.position.y = height / 2 + frameThick / 2;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  // Bottom rail (thicker)
  const botThick = frameThick * 2;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, botThick, frameDepth), frameMat);
  bot.position.y = -height / 2 - botThick / 2;
  bot.castShadow = true;
  bot.receiveShadow = true;
  group.add(bot);

  // Side frames
  const sideGeom = new THREE.BoxGeometry(frameThick, height, frameDepth);
  const left = new THREE.Mesh(sideGeom, frameMat);
  left.position.x = -width / 2 - frameThick / 2;
  left.castShadow = true;
  left.receiveShadow = true;
  group.add(left);

  const right = left.clone();
  right.position.x = width / 2 + frameThick / 2;
  group.add(right);
}

/** Full-wall window — minimal frame (half thickness) */
function _buildWindowFullWall(group, width, height, glassThickness, frameThick, frameDepth) {
  const thinFrame = frameThick * 0.5;

  const pane = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, glassThickness),
    new THREE.MeshPhysicalMaterial({
      color: COLORS.WINDOW_GLASS, transparent: true,
      opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
      roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
    })
  );
  pane.receiveShadow = true;
  group.add(pane);

  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });

  const top = new THREE.Mesh(new THREE.BoxGeometry(width + thinFrame * 2, thinFrame, frameDepth), frameMat);
  top.position.y = height / 2 + thinFrame / 2;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const bot = top.clone();
  bot.position.y = -height / 2 - thinFrame / 2;
  group.add(bot);

  const sideGeom = new THREE.BoxGeometry(thinFrame, height, frameDepth);
  const left = new THREE.Mesh(sideGeom, frameMat);
  left.position.x = -width / 2 - thinFrame / 2;
  left.castShadow = true;
  left.receiveShadow = true;
  group.add(left);

  const right = left.clone();
  right.position.x = width / 2 + thinFrame / 2;
  group.add(right);
}

/** Casement window — same as standard geometry */
function _buildWindowCasement(group, width, height, glassThickness, frameThick, frameDepth) {
  _buildWindowStandard(group, width, height, glassThickness, frameThick, frameDepth);
}

/** Custom window — glass pane only, no frame, semi-transparent */
function _buildWindowCustom(group, width, height, glassThickness) {
  const pane = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, glassThickness),
    new THREE.MeshPhysicalMaterial({
      color: COLORS.WINDOW_GLASS, transparent: true,
      opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY * 0.7,
      roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
    })
  );
  pane.receiveShadow = true;
  group.add(pane);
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

    // Dispatch door leaf by type
    const doorType = door.door_type || 'single';
    switch (doorType) {
      case 'double':     _buildDoorDouble(grp, width, height, depth, swingOut, isOpen); break;
      case 'swing-both': _buildDoorSwingBoth(grp, width, height, depth, swingOut, isOpen); break;
      case 'folding':    _buildDoorFolding(grp, width, height, depth, isOpen); break;
      case 'sliding':    _buildDoorSliding(grp, width, height, depth, isOpen); break;
      case 'custom':     _buildDoorCustom(grp, width, height, depth); break;
      default:           _buildDoorSingle(grp, width, height, depth, swingOut, isOpen); break;
    }

    view.modelGroup.add(grp);
    view.meshes.push(grp);
  });
}

// ─── Door type builders (3D) ─────────────────────────────────────────────────

/** Single leaf — identical to previous inline code */
function _buildDoorSingle(grp, width, height, depth, swingOut, isOpen) {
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
}

/** Double door — two pivots with half-width leaves mirrored */
function _buildDoorDouble(grp, width, height, depth, swingOut, isOpen) {
  const halfW = width / 2;
  const leafMat = new THREE.MeshStandardMaterial({ color: COLORS.DOOR_LEAF });

  // Left pivot (hinged at -width/2)
  const pivotL = new THREE.Group();
  pivotL.position.set(-width / 2, 0, 0);
  pivotL.userData = { type: 'door-pivot' };
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, depth), leafMat);
  doorL.position.set(halfW / 2, height / 2, 0);
  doorL.castShadow = true;
  doorL.receiveShadow = true;
  pivotL.add(doorL);

  const openAngleL = swingOut ? Math.PI / 2 : -Math.PI / 2;
  const closedAngleL = swingOut ? Math.PI / 6 : -Math.PI / 6;
  pivotL.rotation.y = isOpen ? openAngleL : closedAngleL;
  grp.add(pivotL);

  // Right pivot (hinged at +width/2, mirrored rotation)
  const pivotR = new THREE.Group();
  pivotR.position.set(width / 2, 0, 0);
  pivotR.userData = { type: 'door-pivot' };
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, depth), leafMat);
  doorR.position.set(-halfW / 2, height / 2, 0);
  doorR.castShadow = true;
  doorR.receiveShadow = true;
  pivotR.add(doorR);

  const openAngleR = swingOut ? -Math.PI / 2 : Math.PI / 2;
  const closedAngleR = swingOut ? -Math.PI / 6 : Math.PI / 6;
  pivotR.rotation.y = isOpen ? openAngleR : closedAngleR;
  grp.add(pivotR);
}

/** Swing-both — same pivot as single (visual difference is 2D only) */
function _buildDoorSwingBoth(grp, width, height, depth, swingOut, isOpen) {
  _buildDoorSingle(grp, width, height, depth, swingOut, isOpen);
}

/** Folding door — 4 thin panels with Z offsets */
function _buildDoorFolding(grp, width, height, depth, isOpen) {
  const panels = 4;
  const panelW = width / panels;
  const leafMat = new THREE.MeshStandardMaterial({ color: COLORS.DOOR_LEAF });
  const panelGeom = new THREE.BoxGeometry(panelW, height, depth);

  for (let i = 0; i < panels; i++) {
    const panel = new THREE.Mesh(panelGeom, leafMat);
    panel.castShadow = true;
    panel.receiveShadow = true;

    if (isOpen) {
      // Stacked near left jamb
      panel.position.set(-width / 2 + panelW / 2, height / 2, i * (depth + 1));
    } else {
      // Spread across opening with slight Z stagger
      panel.position.set(-width / 2 + panelW / 2 + i * panelW, height / 2, i % 2 === 0 ? 0 : depth);
    }

    grp.add(panel);
  }
}

/** Sliding door — panel slides along X, no pivot */
function _buildDoorSliding(grp, width, height, depth, isOpen) {
  const leafMat = new THREE.MeshStandardMaterial({ color: COLORS.DOOR_LEAF });
  const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), leafMat);
  doorM.position.set(isOpen ? width / 2 : 0, height / 2, 0);
  doorM.castShadow = true;
  doorM.receiveShadow = true;

  grp.add(doorM);
}

/** Custom door — semi-transparent panel, no pivot */
function _buildDoorCustom(grp, width, height, depth) {
  const mat = new THREE.MeshStandardMaterial({
    color: COLORS.DOOR_LEAF,
    transparent: true,
    opacity: 0.5,
  });
  const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
  doorM.position.set(0, height / 2, 0);
  doorM.castShadow = true;
  doorM.receiveShadow = true;

  grp.add(doorM);
}

// ─── Aesthetics ─────────────────────────────────────────────────────────────

const AESTHETIC_TYPE_MAP = new Map(AESTHETIC_TYPES.map(t => [t.id, t]));

function _aestheticGeomKey(type) {
  if (type === 'table_round' || type === 'plant') return 'cylinder';
  if (type === 'rug') return 'rug';
  return 'box';
}

function _buildAesthetics(view, floorConfig = null, yOffset = 0) {
  const aesthetics = (floorConfig || view.config).aesthetics;
  if (!aesthetics?.length) return;

  const rooms = (floorConfig || view.config).rooms || [];
  const floorH = (floorConfig || view.config)?.height ?? 300;
  const roomMap = new Map(rooms.map(r => {
    const xs = r.points.map(p => p[0]);
    const zs = r.points.map(p => p[1]);
    return [r.id, { minX: Math.min(...xs), minZ: Math.min(...zs) }];
  }));

  // Group by geomKey+colorHex for InstancedMesh batching.
  // Stairs are handled individually (multi-mesh per item).
  const instanceGroups = new Map(); // `${geomKey}|${colorHex}` → { geomKey, colorHex, items[] }

  aesthetics.forEach(aesthetic => {
    const room = roomMap.get(aesthetic.room);
    if (!room) return;

    const typeInfo = AESTHETIC_TYPE_MAP.get(aesthetic.type) || AESTHETIC_TYPE_MAP.get('custom');
    const w = aesthetic.w || 100;
    const d = aesthetic.d || 100;
    const h3d = typeInfo?.h3d ?? 80;
    const rot = ((aesthetic.rot || 0) * Math.PI) / 180;
    const absX = room.minX + (aesthetic.x || 0) + w / 2;
    const absZ = room.minZ + (aesthetic.z || 0) + d / 2;
    const colorHex = parseInt((aesthetic.color || typeInfo?.color || '#607d8b').replace('#', ''), 16);

    if (aesthetic.type === 'stairs') {
      // Stairs: multiple meshes per element, cannot be instanced
      const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7, metalness: 0.05 });
      const numSteps = Math.max(4, Math.round(d / 20));
      const stepD = d / numSteps;
      const stepH = floorH / numSteps;
      const grp = new THREE.Group();
      grp.position.set(absX, yOffset, absZ);
      grp.rotation.y = -rot;
      grp.userData = { type: 'aesthetic', id: aesthetic.id };
      for (let i = 0; i < numSteps; i++) {
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(w, stepH, stepD), mat);
        stepMesh.position.set(0, stepH * (i + 0.5), -d / 2 + stepD * (i + 0.5));
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        grp.add(stepMesh);
      }
      view.modelGroup.add(grp);
      return;
    }

    const geomKey = _aestheticGeomKey(aesthetic.type);
    const groupKey = `${geomKey}|${colorHex}`;
    if (!instanceGroups.has(groupKey)) {
      instanceGroups.set(groupKey, { geomKey, colorHex, isRug: aesthetic.type === 'rug', items: [] });
    }
    instanceGroups.get(groupKey).items.push({ aesthetic, absX, absZ, w, d, h3d, rot });
  });

  const dummy = new THREE.Object3D();

  for (const { geomKey, colorHex, isRug, items } of instanceGroups.values()) {
    const count = items.length;
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7, metalness: 0.05 });

    // Unit geometry — scale encoded in instance matrix
    let baseGeom;
    if (geomKey === 'cylinder') baseGeom = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
    else baseGeom = new THREE.BoxGeometry(1, 1, 1);

    const mesh = new THREE.InstancedMesh(baseGeom, mat, count);
    mesh.castShadow = !isRug;
    mesh.receiveShadow = true;
    mesh.userData = { type: 'aesthetic-batch', geomKey };

    items.forEach(({ aesthetic, absX, absZ, w, d, h3d, rot }, i) => {
      dummy.position.set(absX, yOffset + (isRug ? 1 : Math.max(h3d, 1) / 2), absZ);
      dummy.rotation.set(0, -rot, 0);
      if (geomKey === 'cylinder') {
        const radius = Math.min(w, d);
        dummy.scale.set(radius, Math.max(h3d, 1), radius);
      } else if (isRug) {
        dummy.scale.set(w, 2, d);
      } else {
        dummy.scale.set(w, Math.max(h3d, 1), d);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    view.modelGroup.add(mesh);
  }
}
