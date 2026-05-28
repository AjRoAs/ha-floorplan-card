import * as THREE from 'three';
import { DIMENSIONS, COLORS, THEME } from '../../constants.js';
import { getCameraDirection } from '../../utils/cameraDirection.js';
import { resolveEntityWorldPosition, resolveCameraFOV } from '../../utils/floorplanLogic.js';

let _cachedFovGradientTexture = null;

export function buildEntities(view, WALL_HEIGHT, floorConfig = null, yOffset = 0) {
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

  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
    alphaMap: _cachedFovGradientTexture,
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

  view.modelGroup.add(grp);
  view.meshes.push(grp);
}
