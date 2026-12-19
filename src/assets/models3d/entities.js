import * as THREE from 'three';
import { DIMENSIONS, COLORS, THEME } from '../../constants.js';
import { getCameraDirection } from '../../utils/cameraDirection.js';
import { resolveEntityWorldPosition, resolveCameraFOV, resolveSupportSurfaceHeight } from '../../utils/floorplanLogic.js';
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

/** Yaw for a model facing local +z so it looks along the 2D screen direction (cos a, -sin a). */
export function cameraYaw(angleRad) {
  return Math.atan2(Math.cos(angleRad), -Math.sin(angleRad));
}

const SURFACE_PLACED_TYPES = new Set([
  'speaker', 'media', 'tv', 'desktop_pc', 'tablet',
  'vacuum', 'vacuum_dock', 'ac_portable', 'fan_pedestal', 'person',
]);

// Offset from mesh local origin to its bottom face (so bottom rests flush on floor or furniture top)
const DEVICE_BASE_LIFT = {
  speaker: 15,
  media: 6,
  tv: 36,
  desktop_pc: 10,
  tablet: 9,
  vacuum: 0,
  vacuum_dock: 0,
  ac_portable: 0,
  fan_pedestal: 0,
  person: 0,
};

export function buildEntities(view, WALL_HEIGHT, floorConfig = null, yOffset = 0, floorRoomMap = null) {
  const cfg = floorConfig || view.config;
  const entities = cfg.entities || [];
  const aesthetics = cfg.aesthetics || [];
  const roomMap = floorRoomMap || view._roomMap;

  entities.forEach((ent) => {
    const pos = resolveEntityWorldPosition(ent, roomMap);
    if (!pos.valid) return;
    const { resolvedEnt, x, z } = pos;
    const hasExplicitHeight = typeof ent.height_offset === 'number';

    if (resolvedEnt.type === 'light') {
      _buildLight(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else if (resolvedEnt.type === 'camera') {
      _buildCameraAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else if (['sensor', 'motion_sensor', 'door_sensor'].includes(resolvedEnt.type)) {
      _buildSensorAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else if (resolvedEnt.type === 'climate') {
      _buildClimateAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset);
    } else {
      const supportY = !hasExplicitHeight && SURFACE_PLACED_TYPES.has(resolvedEnt.type)
        ? resolveSupportSurfaceHeight(x, z, aesthetics, roomMap)
        : null;
      _buildSmartDevice3D(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset, supportY, hasExplicitHeight);
    }
  });
}

// ─── GLTF-backed builders (async, cancellation-safe, with procedural fallback) ─

async function _buildCameraAsync(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset) {
  const gen = view._sceneGeneration;
  const hRatio = typeof resolvedEnt.height_offset === 'number' ? resolvedEnt.height_offset : 0.9;
  const y = yOffset + hRatio * WALL_HEIGHT;

  // Same direction as the 2D/editor/Pixel FOV wedge: screen vector (cos a, -sin a)
  const { angleRad } = getCameraDirection(resolvedEnt, x, z, { invertZ: true });

  const camGroup = new THREE.Group();
  camGroup.position.set(x, y, z);
  camGroup.userData = { type: 'camera', entityId: resolvedEnt.entity_id };
  // Model looks down local +z (lens, FOV cone); rotation.y = θ maps +z to (sin θ, cos θ)
  camGroup.rotation.y = cameraYaw(angleRad);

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
  sGroup.userData = { type: resolvedEnt.type || 'sensor', entityId: resolvedEnt.entity_id };
  if (typeof resolvedEnt.rot === 'number') sGroup.rotation.y = -(resolvedEnt.rot * Math.PI) / 180;

  if (resolvedEnt.type === 'door_sensor') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const main = new THREE.Mesh(new THREE.BoxGeometry(3.5, 9, 2.5), bodyMat);
    main.position.x = -2.5;
    main.castShadow = true;
    const magnet = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6, 2), bodyMat);
    magnet.position.x = 2.5;
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x000000, emissiveIntensity: 0 })
    );
    led.position.set(-2.5, 2.5, 1.4);
    led.userData.type = 'device-accent';
    sGroup.add(main, magnet, led);
    view.modelGroup.add(sGroup);
    view.meshes.push(sGroup);
    view.updateEntityMeshesVisibility?.();
    view.markShadowsDirty?.();
    view.requestRender?.();
    return;
  }

  const isMotion = resolvedEnt.type === 'motion_sensor'
    || resolvedEnt.entity_id.includes('motion')
    || resolvedEnt.entity_id.includes('occupancy');
  const modelName = resolvedEnt.entity_id.includes('temp')
    ? 'entity-sensor-temp'
    : isMotion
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
  if (typeof resolvedEnt.rot === 'number') grp.rotation.y = -(resolvedEnt.rot * Math.PI) / 180;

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

// ─── Procedural 3D Smart Devices (TV, Speaker, Media, Fan, Lock, Vacuum, Switch) ─

function _buildSmartDevice3D(view, resolvedEnt, x, z, WALL_HEIGHT, yOffset, supportY = null, hasExplicitHeight = false) {
  const type = resolvedEnt.type;
  const hRatio = typeof resolvedEnt.height_offset === 'number'
    ? resolvedEnt.height_offset
    : (DIMENSIONS.ENTITY_POSITION_DEFAULTS[type]?.height_offset ?? 0.45);
  const y = supportY !== null
    ? yOffset + supportY + (DEVICE_BASE_LIFT[type] ?? 0)
    : yOffset + hRatio * WALL_HEIGHT;

  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.userData = { type, entityId: resolvedEnt.entity_id };
  if (typeof resolvedEnt.rot === 'number') grp.rotation.y = -(resolvedEnt.rot * Math.PI) / 180;

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.3 });

  if (type === 'tv' || type === 'tv_wall') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(82, 48, 4), bodyMat);
    frame.castShadow = true;
    grp.add(frame);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(76, 42, 1), glowMat);
    screen.position.z = 2.2;
    screen.userData.type = 'device-accent';
    grp.add(screen);
    if (type === 'tv') {
      const neck = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 4), bodyMat);
      neck.position.set(0, -29, -1);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(36, 2.5, 16), bodyMat);
      stand.position.set(0, -35, 0);
      grp.add(neck, stand);
    }
  } else if (type === 'speaker') {
    const box = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, 30, 16), bodyMat);
    box.castShadow = true;
    grp.add(box);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(8, 1.5, 8, 20), glowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 15.2;
    ring.userData.type = 'device-accent';
    grp.add(ring);
  } else if (type === 'speaker_ceiling' || type === 'access_point') {
    const discMat = type === 'access_point' ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }) : bodyMat;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(13, 14, 4, 20), discMat);
    grp.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(8, 1.4, 8, 20), glowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -2.2;
    ring.userData.type = 'device-accent';
    grp.add(ring);
  } else if (type === 'ac_wall') {
    const unitMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
    const unit = new THREE.Mesh(new THREE.BoxGeometry(84, 26, 20), unitMat);
    unit.castShadow = true;
    grp.add(unit);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(72, 4, 2), glowMat);
    vent.position.set(0, -8, 10.2);
    vent.userData.type = 'device-accent';
    grp.add(vent);
  } else if (type === 'ac_portable') {
    if (!hasExplicitHeight && supportY === null) grp.position.y = yOffset;
    const unitMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });
    const unit = new THREE.Mesh(new THREE.BoxGeometry(38, 72, 34), unitMat);
    unit.position.y = 36;
    unit.castShadow = true;
    grp.add(unit);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(26, 12, 2), glowMat);
    vent.position.set(0, 56, 17.2);
    vent.userData.type = 'device-accent';
    grp.add(vent);
  } else if (type === 'media') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(36, 12, 24), bodyMat);
    deck.castShadow = true;
    grp.add(deck);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(28, 3, 1.5), glowMat);
    bar.position.set(0, 0, 12.2);
    bar.userData.type = 'device-accent';
    grp.add(bar);
  } else if (type === 'fan' || type === 'fan_ceiling') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 18, 10), bodyMat);
    rod.position.y = 9;
    grp.add(rod);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6, 16), bodyMat);
    grp.add(hub);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(48, 1.8, 11), glowMat);
      blade.position.set(Math.cos(a) * 28, 0, Math.sin(a) * 28);
      blade.rotation.y = -a;
      blade.userData.type = 'device-accent';
      grp.add(blade);
    }
  } else if (type === 'fan_pedestal') {
    if (!hasExplicitHeight && supportY === null) grp.position.y = yOffset;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(18, 20, 4, 16), bodyMat);
    base.position.y = 2;
    grp.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 102, 10), bodyMat);
    pole.position.y = 53;
    grp.add(pole);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 8, 18), glowMat);
    head.rotation.x = Math.PI / 2;
    head.position.y = 108;
    head.userData.type = 'device-accent';
    grp.add(head);
  } else if (type === 'desktop_pc') {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(46, 28, 3), bodyMat);
    mon.position.set(-8, 14, 0);
    grp.add(mon);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(42, 24, 1), glowMat);
    scr.position.set(-8, 14, 1.8);
    scr.userData.type = 'device-accent';
    grp.add(scr);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(16, 40, 34), bodyMat);
    tower.position.set(24, 10, 0);
    grp.add(tower);
  } else if (type === 'tablet') {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 18, 2), bodyMat);
    grp.add(pad);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(21, 15, 0.8), glowMat);
    scr.position.z = 1.2;
    scr.userData.type = 'device-accent';
    grp.add(scr);
  } else if (type === 'person') {
    if (!hasExplicitHeight && supportY === null) grp.position.y = yOffset;
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4, 72, 10), legMat);
    legL.position.set(-6, 36, 0);
    grp.add(legL);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4, 72, 10), legMat);
    legR.position.set(6, 36, 0);
    grp.add(legR);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(13, 11, 56, 14), glowMat);
    torso.position.y = 98;
    torso.castShadow = true;
    torso.userData.type = 'device-accent';
    grp.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(11.5, 14, 12), new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 }));
    head.position.y = 140;
    head.castShadow = true;
    grp.add(head);
  } else if (type === 'garage_door' || type === 'auto_gate' || type === 'auto_door') {
    if (typeof resolvedEnt.height_offset !== 'number') grp.position.y = yOffset;
    const w = type === 'garage_door' ? 230 : type === 'auto_gate' ? 240 : 120;
    const h = type === 'garage_door' ? 205 : type === 'auto_gate' ? 155 : 210;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 7), bodyMat);
    panel.position.y = h / 2;
    panel.castShadow = true;
    grp.add(panel);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w - 16, 10, 9), glowMat);
    bar.position.y = h - 18;
    bar.userData.type = 'device-accent';
    grp.add(bar);
  } else if (type === 'projector') {
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 12, 8), bodyMat);
    mount.position.y = 6;
    grp.add(mount);
    const box = new THREE.Mesh(new THREE.BoxGeometry(32, 11, 26), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
    box.castShadow = true;
    grp.add(box);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.5, 3, 16), glowMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(8, 0, 14);
    lens.userData.type = 'device-accent';
    grp.add(lens);
  } else if (type === 'plug') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 1.5), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    grp.add(plate);
    const body = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 4), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
    body.position.z = 2.5;
    grp.add(body);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), glowMat);
    led.position.set(2, 2, 4.6);
    led.userData.type = 'device-accent';
    grp.add(led);
  } else if (type === 'vacuum' || type === 'vacuum_dock') {
    if (!hasExplicitHeight && supportY === null) grp.position.y = yOffset;
    if (type === 'vacuum_dock') {
      // Charging dock behind the robot (local -z)
      const dock = new THREE.Mesh(new THREE.BoxGeometry(30, 12, 10), bodyMat);
      dock.position.set(0, 6, -22);
      dock.castShadow = true;
      grp.add(dock);
    }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 9, 20), bodyMat);
    disc.position.y = 4.5;
    disc.castShadow = true;
    grp.add(disc);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 4, 14), glowMat);
    turret.position.y = 10.5;
    turret.userData.type = 'device-accent';
    grp.add(turret);
  } else if (type === 'lock') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(8, 18, 4), bodyMat);
    housing.castShadow = true;
    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(10, 2.2, 2),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.7 })
    );
    lever.position.set(3, -3, 3);
    const led = new THREE.Mesh(new THREE.BoxGeometry(4, 1.8, 1), glowMat);
    led.position.set(0, 5.5, 2.2);
    led.userData.type = 'device-accent';
    grp.add(housing, lever, led);
  } else if (type === 'switch') {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(9, 13, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 7, 2.4),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 })
    );
    rocker.position.z = 1;
    const led = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 1), glowMat);
    led.position.set(0, -4.2, 1.5);
    led.userData.type = 'device-accent';
    grp.add(plate, rocker, led);
  } else if (type === 'cover') {
    const headrail = new THREE.Mesh(new THREE.BoxGeometry(90, 8, 8), bodyMat);
    headrail.position.y = 22;
    headrail.castShadow = true;
    grp.add(headrail);
    const slatMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(86, 4, 2), slatMat);
      slat.position.y = 14 - i * 8;
      grp.add(slat);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(86, 3, 3), glowMat);
    bar.position.y = -18;
    bar.userData.type = 'device-accent';
    grp.add(bar);
  } else if (type === 'alarm') {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(16, 20, 4), bodyMat);
    panel.castShadow = true;
    const keypad = new THREE.Mesh(
      new THREE.BoxGeometry(11, 8, 1),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
    );
    keypad.position.set(0, -3, 2.2);
    const strobe = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 1.5), glowMat);
    strobe.position.set(0, 6.5, 2.3);
    strobe.userData.type = 'device-accent';
    grp.add(panel, keypad, strobe);
  } else {
    // generic smart puck
    const pod = new THREE.Mesh(new THREE.BoxGeometry(14, 18, 5), bodyMat);
    grp.add(pod);
    const led = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 10), glowMat);
    led.position.z = 3;
    led.userData.type = 'device-accent';
    grp.add(led);
  }

  view.modelGroup.add(grp);
  view.meshes.push(grp);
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
  fovCone.rotation.x = -Math.PI / 2; // apex at the lens, opening towards local +z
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
  if (resolvedEnt.type === 'motion_sensor' || resolvedEnt.entity_id.includes('motion') || resolvedEnt.entity_id.includes('occupancy')) color = E.SENSOR_COLOR_MOTION;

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
  if (resolvedEnt.light_type === 'strip' || resolvedEnt.light_type === 'tube') hRatio = 0.95;
  if (resolvedEnt.light_type === 'lamp') hRatio = 0.6;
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
  } else if (resolvedEnt.light_type === 'strip' || resolvedEnt.light_type === 'tube') {
    const isTube = resolvedEnt.light_type === 'tube';
    light = new THREE.PointLight(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR, 0, DIMENSIONS.ENTITIES_3D.STRIP_DISTANCE, 2);
    light.position.set(x, y, z);
    view.modelGroup.add(light);

    const len = resolvedEnt.length
      ?? (isTube ? DIMENSIONS.ENTITIES_3D.TUBE_LENGTH_DEFAULT : DIMENSIONS.ENTITIES_3D.STRIP_LENGTH_DEFAULT);
    // Tube: 4 cm cylinder laid along local X
    const geom = isTube ? new THREE.CylinderGeometry(2, 2, len, 12).rotateZ(Math.PI / 2) : new THREE.BoxGeometry(len, 3, 3);
    const mat = new THREE.MeshStandardMaterial({ color: COLORS.WALL, emissive: COLORS.BLACK });
    const stripMesh = new THREE.Mesh(geom, mat);
    stripMesh.position.set(x, y, z);
    stripMesh.rotation.y = -((resolvedEnt.rot || 0) * Math.PI) / 180;
    stripMesh.castShadow = true;
    stripMesh.receiveShadow = true;
    view.modelGroup.add(stripMesh);
    mesh = stripMesh;
    bulbMesh = stripMesh;
  } else if (resolvedEnt.light_type === 'lamp') {
    // Floor lamp: pole from the floor up to a shade; wrapped in a single group for visibility & picking
    light = new THREE.PointLight(DIMENSIONS.ENTITIES_3D.LIGHT_COLOR, 0, DIMENSIONS.ENTITIES_3D.POINT_DISTANCE, 2);
    light.position.set(x, y, z);
    view.modelGroup.add(light);

    const lampGroup = new THREE.Group();
    lampGroup.position.set(x, yOffset, z);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 });
    const poleH = Math.max(10, y - yOffset - 10);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 3, 20), poleMat);
    base.position.set(0, 1.5, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, poleH, 10), poleMat);
    pole.position.set(0, poleH / 2, 0);
    pole.castShadow = true;

    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(12, 20, 26, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: COLORS.WALL, emissive: COLORS.BLACK, side: THREE.DoubleSide, roughness: 0.8 })
    );
    shade.position.set(0, (y - yOffset) + 3, 0);
    lampGroup.add(base, pole, shade);
    view.modelGroup.add(lampGroup);
    mesh = lampGroup;
    bulbMesh = shade;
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
  const glowSize = resolvedEnt.light_type === 'strip' || resolvedEnt.light_type === 'tube' ? 90 : 72;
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
