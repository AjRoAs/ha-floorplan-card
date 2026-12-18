import * as THREE from 'three';
import { DIMENSIONS, COLORS, THEME } from '../../constants.js';
import { getCameraDirection } from '../../utils/cameraDirection.js';
import { resolveEntityWorldPosition, resolveCameraFOV } from '../../utils/floorplanLogic.js';
import { loadModel } from './loader.js';

let _cachedFovGradientTexture = null;
let _cachedGlowTexture = null;

function _getGlowSpriteTexture() {
  if (_cachedGlowTexture) return _cachedGlowTexture;
  const cvs = document.createElement('canvas');
  cvs.width = 64;
  cvs.height = 64;
  const ctx = cvs.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  _cachedGlowTexture = new THREE.CanvasTexture(cvs);
  _cachedGlowTexture.userData = { shared: true };
  return _cachedGlowTexture;
}

export function buildEntities(view, WALL_HEIGHT, floorConfig = null, yOffset = 0, floorRoomMap = null) {
  const cfg = floorConfig || view.config;
  const entities = cfg.entities || [];
  const roomMap = floorRoomMap || view._roomMap;

  entities.forEach((ent) => {
    const pos = resolveEntityWorldPosition(ent, roomMap);
    if (!pos.valid) return;
    const { resolvedEnt, x, z } = pos;

    if (resolvedEnt.type === 'light') {
      _buildLight(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else if (resolvedEnt.type === 'camera') {
      _buildCameraAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else if (resolvedEnt.type === 'sensor') {
      _buildSensorAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else if (resolvedEnt.type === 'climate') {
      _buildClimateAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    }
  });
}

// ─── GLTF-backed builders (async, cancellation-safe, with procedural fallback) ─

async function _buildCameraAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset) {
  const gen = view._sceneGeneration;
  const hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.9;
  const y = yOffset + hRatio * WALL_HEIGHT;

  const { targetX, targetZ } = getCameraDirection(resolvedEnt, x, z, { invertX: true, invertZ: true });

  const camGroup = new THREE.Group();
  camGroup.position.set(x, y, z);
  camGroup.userData = { type: 'camera', entityId: resolvedEnt.entity_id };
  camGroup.rotation.y = Math.atan2(targetX - x, -(targetZ - z));

  _addFovCone(camGroup, resolvedEnt);

  const model = await loadModel('entity-camera');
  if (view._sceneGeneration !== gen || !view.modelGroup) return;

  if (model) {
    model.scale.setScalar(1);
    camGroup.add(model);
  } else {
    _addCameraGeometry(camGroup);
  }

  view.modelGroup.add(camGroup);
  view.meshes.push(camGroup);
  view.updateEntityMeshesVisibility?.();
  view.markShadowsDirty?.();
  view.requestRender?.();
}

async function _buildSensorAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset) {
  const gen = view._sceneGeneration;
  const hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.5;
  const y = yOffset + hRatio * WALL_HEIGHT;

  const sGroup = new THREE.Group();
  sGroup.position.set(x, y, z);
  sGroup.userData = { type: 'sensor', entityId: resolvedEnt.entity_id };
  if (typeof resolvedEnt.rot === 'number') sGroup.rotation.y = (resolvedEnt.rot * Math.PI) / 180;

  const modelName = resolvedEnt.entity_id.includes('temp')
    ? 'entity-sensor-temp'
    : resolvedEnt.entity_id.includes('motion') || resolvedEnt.entity_id.includes('occupancy')
      ? 'entity-sensor-motion'
      : 'entity-sensor';

  const model = await loadModel(modelName);
  if (view._sceneGeneration !== gen || !view.modelGroup) return;

  if (model) {
    sGroup.add(model);
  } else {
    _addSensorGeometry(sGroup, resolvedEnt);
  }

  view.modelGroup.add(sGroup);
  view.meshes.push(sGroup);
  view.updateEntityMeshesVisibility?.();
  view.markShadowsDirty?.();
  view.requestRender?.();
}

async function _buildClimateAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset) {
  const gen = view._sceneGeneration;
  const hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.55;
  const y = yOffset + hRatio * WALL_HEIGHT;

  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.userData = { type: 'climate', entityId: resolvedEnt.entity_id };
  if (typeof resolvedEnt.rot === 'number') grp.rotation.y = (resolvedEnt.rot * Math.PI) / 180;

  // Clone materials so each thermostat dial updates color independently
  const model = await loadModel('entity-climate', { cloneMaterials: true });
  if (view._sceneGeneration !== gen || !view.modelGroup) return;

  if (model) {
    model.traverse((child) => {
      if (child.isMesh && child.name === 'dial') child.userData.type = 'climate-dial';
      if (child.isMesh && child.name === 'panel') child.userData.type = 'climate-panel';
    });
    grp.add(model);
  } else {
    _addClimateGeometry(grp);
  }

  view.modelGroup.add(grp);
  view.meshes.push(grp);
  view.updateEntityMeshesVisibility?.();
  view.markShadowsDirty?.();
  view.requestRender?.();
}

// ─── Procedural fallbacks ────────────────────────────────────────────────────

function _addFovCone(camGroup, resolvedEnt) {
  const { range, fovRad } = resolveCameraFOV(resolvedEnt);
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
    _cachedFovGradientTexture.userData = { shared: true };
    _cachedFovGradientTexture.needsUpdate = true;
  }

  const fovCone = new THREE.Mesh(
    coneGeom,
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
      alphaMap: _cachedFovGradientTexture,
    })
  );
  fovCone.userData = { type: 'camera-fov' };
  fovCone.rotation.x = Math.PI / 2;
  camGroup.add(fovCone);
}

function _addCameraGeometry(camGroup) {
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
}

function _addSensorGeometry(sGroup, resolvedEnt) {
  const E = DIMENSIONS.ENTITIES_3D;
  let color = E.SENSOR_COLOR_DEFAULT;
  if (resolvedEnt.entity_id.includes('temp')) color = E.SENSOR_COLOR_TEMP;
  if (resolvedEnt.entity_id.includes('motion') || resolvedEnt.entity_id.includes('occupancy')) color = E.SENSOR_COLOR_MOTION;

  const geom = new THREE.CylinderGeometry(
    DIMENSIONS.SENSOR_SIZE / 2,
    DIMENSIONS.SENSOR_SIZE / 2,
    E.SENSOR_CYLINDER_HEIGHT,
    E.SENSOR_CYLINDER_SEGMENTS
  );
  geom.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  sGroup.add(mesh);
}

function _addClimateGeometry(grp) {
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(22, 30, 4),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 })
  );
  panel.castShadow = true;
  panel.receiveShadow = true;
  panel.userData = { type: 'climate-panel' };
  grp.add(panel);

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
}

// ─── Light (procedural with soft additive halo sprite, GPU texture-unit safe) ─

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
    light.penumbra = 0.45;
    light.decay = 2;
    light.distance = DIMENSIONS.ENTITIES_3D.SPOT_DISTANCE;

    const tx = x + (resolvedEnt.target_offset ? resolvedEnt.target_offset.x || 0 : 0);
    const tz = z + (resolvedEnt.target_offset ? resolvedEnt.target_offset.z || 0 : 0);

    light.target.position.set(tx, yOffset, tz);
    view.modelGroup.add(light);
    view.modelGroup.add(light.target);

    const sz = DIMENSIONS.LIGHT_BULB_SIZE;
    const geom = new THREE.ConeGeometry(sz, sz * 0.7, 16);
    const mat = new THREE.MeshStandardMaterial({ color: COLORS.GROUND, roughness: 0.5 });
    const simpleFixture = new THREE.Mesh(geom, mat);
    simpleFixture.position.set(x, y, z);
    simpleFixture.lookAt(tx, yOffset, tz);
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
    stripMesh.rotation.y = ((resolvedEnt.rot || 0) * Math.PI) / 180;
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
    bMesh.castShadow = false;
    bMesh.receiveShadow = true;
    view.modelGroup.add(bMesh);
    mesh = bMesh;
    bulbMesh = bMesh;
  }

  // Avoid exceeding WebGL MAX_TEXTURE_IMAGE_UNITS on mobile/tablets (sunLight handles primary shadows)
  light.castShadow = false;
  light.visible = false;

  // Lightweight additive glow halo sprite for visual bloom around lit fixtures
  const glowMat = new THREE.SpriteMaterial({
    map: _getGlowSpriteTexture(),
    color: DIMENSIONS.ENTITIES_3D.LIGHT_COLOR,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.position.set(x, y, z);
  const glowSize = resolvedEnt.light_type === 'strip' ? 90 : 72;
  glowSprite.scale.set(glowSize, glowSize, 1);
  glowSprite.visible = false;
  view.modelGroup.add(glowSprite);

  mesh.userData = { entityId: resolvedEnt.entity_id };
  view.meshes.push(mesh);
  view.lightsMap[resolvedEnt.entity_id] = {
    light,
    bulbMesh,
    mesh,
    glowSprite,
    type: resolvedEnt.light_type || 'bulb',
  };
}
