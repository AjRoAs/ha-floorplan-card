import * as THREE from 'three';
import { DIMENSIONS, COLORS } from '../../constants.js';
import { resolveWindowConfig, getItemEntities } from '../../utils/configResolver.js';
import { getOpeningState } from '../../utils/floorplanLogic.js';
import { getProjectedDist } from '../../utils/helpers.js';

function _applyWindowStatusLed(ledMesh, state) {
  if (!ledMesh?.material) return;
  const hex = state === 'open' ? 0xf59e0b : state === 'locked' ? 0x22c55e : 0x64748b;
  const active = state === 'open' || state === 'locked';
  ledMesh.material.color.setHex(hex);
  if (ledMesh.material.emissive) {
    ledMesh.material.emissive.setHex(active ? hex : 0x000000);
    ledMesh.material.emissiveIntensity = active ? 1.1 : 0;
  }
}

function _addSashTrim(parent, w, h, d, frameMat) {
  const t = 2.2;
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, t, d), frameMat);
  top.position.y = h / 2 - t / 2;
  const bot = top.clone();
  bot.position.y = -h / 2 + t / 2;
  const left = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), frameMat);
  left.position.x = -w / 2 + t / 2;
  const right = left.clone();
  right.position.x = w / 2 - t / 2;
  parent.add(top, bot, left, right);
}

function _findHostWallLength(win, rooms) {
  if (!rooms?.length) return DIMENSIONS.DEFAULT_WALL_LENGTH;
  for (const room of rooms) {
    const pts = room.points || [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (getProjectedDist(win.x, win.z, a[0], a[1], b[0], b[1]) !== null) {
        return Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
    }
  }
  return DIMENSIONS.DEFAULT_WALL_LENGTH;
}

function _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow, sillMat = null) {
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), frameMat);
  top.position.y = height / 2 + frameThick / 2;
  top.castShadow = castShadow;
  top.receiveShadow = true;
  group.add(top);

  const bot = top.clone();
  bot.position.y = -height / 2 - frameThick / 2;
  group.add(bot);

  // Architectural projecting window sill ledge
  if (sillMat) {
    const sill = new THREE.Mesh(
      new THREE.BoxGeometry(width + frameThick * 2 + 6, 3.2, frameDepth + 6),
      sillMat
    );
    sill.position.y = -height / 2 - frameThick - 1.2;
    sill.castShadow = castShadow;
    sill.receiveShadow = true;
    group.add(sill);
  }

  const sideGeom = new THREE.BoxGeometry(frameThick, height, frameDepth);
  const left = new THREE.Mesh(sideGeom, frameMat);
  left.position.x = -width / 2 - frameThick / 2;
  left.castShadow = castShadow;
  left.receiveShadow = true;
  group.add(left);

  const right = left.clone();
  right.position.x = width / 2 + frameThick / 2;
  group.add(right);
}

export function buildWindows(view, WALL_THICKNESS, floorConfig = null, yOffset = 0, opacity = 1.0, floorIndex = 0) {
  const cfg = floorConfig || view.config;
  const windows = cfg.windows;
  if (!windows?.length) return;

  const castShadow = opacity >= 1;
  // Architectural glazing: crisp clearcoat & sky reflections via scene.environment
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbeeff,
    transparent: true,
    opacity: Math.min(0.42, (DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY + 0.08) * opacity),
    roughness: 0.05,
    metalness: 0.12,
    ior: 1.5,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: COLORS.WINDOW_FRAME,
    roughness: 0.34,
    metalness: 0.55,
    transparent: opacity < 1,
    opacity,
  });
  const sillMat = new THREE.MeshStandardMaterial({
    color: COLORS.WINDOW_SILL,
    roughness: 0.55,
    metalness: 0.12,
    transparent: opacity < 1,
    opacity,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: COLORS.DOOR_HANDLE,
    roughness: 0.25,
    metalness: 0.78,
    transparent: opacity < 1,
    opacity,
  });

  windows.forEach((win, windowIndex) => {
    const wallLen = _findHostWallLength(win, cfg.rooms);
    const resolvedWin = resolveWindowConfig(win, wallLen, DIMENSIONS.WALL_HEIGHT);
    const width = resolvedWin.w;
    const height = resolvedWin.h;
    const glassThickness = 2;
    const frameDepth = WALL_THICKNESS + 4;
    const frameThick = 5;
    const winEntities = getItemEntities(win);
    const opening = getOpeningState(win, view.entities);
    const isOpen = opening.isOpen;

    const group = new THREE.Group();
    const y = resolvedWin.y;
    group.position.set(win.x, yOffset + y + height / 2, win.z);
    group.rotation.y = -((win.rot || 0) * Math.PI) / 180;

    const winType = resolvedWin.window_type || 'standard';
    group.userData = {
      type: 'window',
      windowIndex,
      floorIndex,
      windowType: winType,
      width,
      height,
      glassThickness,
      entities: winEntities,
    };

    switch (winType) {
      case 'sliding':
        _buildWindowSliding(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat, handleMat, isOpen);
        break;
      case 'picture':
        _buildWindowPicture(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat);
        break;
      case 'picture-double':
        _buildWindowMultiPane(group, width, height, glassThickness, frameThick, frameDepth, 2, glassMat, frameMat, castShadow, sillMat);
        break;
      case 'picture-triple':
        _buildWindowMultiPane(group, width, height, glassThickness, frameThick, frameDepth, 3, glassMat, frameMat, castShadow, sillMat);
        break;
      case 'french':
        _buildWindowFrench(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat, handleMat, isOpen);
        break;
      case 'full-wall':
        _buildWindowFullWall(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow);
        break;
      case 'casement':
        _buildWindowCasement(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat, handleMat, isOpen, opening.hasEntities);
        break;
      case 'custom':
        _buildWindowCustom(group, width, height, glassThickness, glassMat);
        break;
      default:
        _buildWindowStandard(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat, handleMat, isOpen);
        break;
    }

    // Status LED bar on top header when linked to HA entities (open / closed / locked)
    if (winEntities.length > 0) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.25,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(Math.min(30, width * 0.35), 2.8, frameDepth + 2.5), ledMat);
      led.position.set(0, height / 2 + frameThick / 2, 0);
      led.userData = { type: 'opening-status-led' };
      _applyWindowStatusLed(led, opening.state);
      group.add(led);
    }

    view.modelGroup.add(group);
    view.meshes.push(group);
  });
}

function _buildWindowStandard(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat, handleMat, isOpen) {
  const pivot = new THREE.Group();
  pivot.position.set(-width / 2, 0, 0);
  pivot.rotation.y = isOpen ? Math.PI / 5 : 0;
  pivot.userData = { type: 'window-pivot' };

  const pane = new THREE.Mesh(new THREE.BoxGeometry(width - 2, height - 2, glassThickness), glassMat);
  pane.position.x = width / 2;
  pane.receiveShadow = true;
  pivot.add(pane);

  const sashGroup = new THREE.Group();
  sashGroup.position.x = width / 2;
  _addSashTrim(sashGroup, width - 1, height - 1, glassThickness + 1.4, frameMat);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(2, 8, glassThickness + 3.5), handleMat);
  latch.position.set(width / 2 - 4, 0, 0);
  sashGroup.add(latch);
  pivot.add(sashGroup);

  group.add(pivot);
  _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow, sillMat);
}

function _buildWindowSliding(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat, handleMat, isOpen) {
  const halfW = width / 2;
  const mullionW = 3;

  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(halfW - mullionW / 2, height, glassThickness), glassMat);
  leftPane.position.x = -halfW / 2;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  const rightGroup = new THREE.Group();
  rightGroup.position.set(isOpen ? -halfW * 0.25 : halfW / 2, 0, glassThickness + 1);
  rightGroup.userData = { type: 'window-sliding-pane', halfW };
  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(halfW - mullionW / 2, height - 2, glassThickness), glassMat);
  rightPane.receiveShadow = true;
  rightGroup.add(rightPane);
  _addSashTrim(rightGroup, halfW - mullionW / 2, height - 1, glassThickness + 1.2, frameMat);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(2, 10, glassThickness + 3), handleMat);
  latch.position.set(-halfW / 2 + 5, 0, 0);
  rightGroup.add(latch);
  group.add(rightGroup);

  const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  mullion.castShadow = castShadow;
  mullion.receiveShadow = true;
  group.add(mullion);

  _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow, sillMat);
}

function _buildWindowPicture(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);
  _addOuterFrame(group, width, height, frameThick * 0.6, frameDepth, frameMat, castShadow, sillMat);
}

function _buildWindowMultiPane(group, width, height, glassThickness, frameThick, frameDepth, panes, glassMat, frameMat, castShadow, sillMat) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);

  const mullionW = 3;
  const step = width / panes;
  for (let i = 1; i < panes; i++) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth * 0.8), frameMat);
    mullion.position.x = -width / 2 + i * step;
    mullion.castShadow = castShadow;
    mullion.receiveShadow = true;
    group.add(mullion);
  }
  _addOuterFrame(group, width, height, frameThick * 0.7, frameDepth, frameMat, castShadow, sillMat);
}

function _buildWindowFrench(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat, handleMat, isOpen) {
  const halfW = width / 2;
  const pivotL = new THREE.Group();
  pivotL.position.set(-width / 2, 0, 0);
  pivotL.rotation.y = isOpen ? Math.PI / 5 : 0;
  pivotL.userData = { type: 'window-pivot', side: 'left' };
  const paneL = new THREE.Mesh(new THREE.BoxGeometry(halfW - 1.5, height - 2, glassThickness), glassMat);
  paneL.position.x = halfW / 2;
  paneL.receiveShadow = true;
  pivotL.add(paneL);
  const sashL = new THREE.Group();
  sashL.position.x = halfW / 2;
  _addSashTrim(sashL, halfW - 1, height - 1, glassThickness + 1.4, frameMat);
  const handleL = new THREE.Mesh(new THREE.BoxGeometry(2, 9, glassThickness + 3.5), handleMat);
  handleL.position.set(halfW / 2 - 4, 0, 0);
  sashL.add(handleL);
  pivotL.add(sashL);
  group.add(pivotL);

  const pivotR = new THREE.Group();
  pivotR.position.set(width / 2, 0, 0);
  pivotR.rotation.y = isOpen ? -Math.PI / 5 : 0;
  pivotR.userData = { type: 'window-pivot', side: 'right' };
  const paneR = new THREE.Mesh(new THREE.BoxGeometry(halfW - 1.5, height - 2, glassThickness), glassMat);
  paneR.position.x = -halfW / 2;
  paneR.receiveShadow = true;
  pivotR.add(paneR);
  const sashR = new THREE.Group();
  sashR.position.x = -halfW / 2;
  _addSashTrim(sashR, halfW - 1, height - 1, glassThickness + 1.4, frameMat);
  const handleR = new THREE.Mesh(new THREE.BoxGeometry(2, 9, glassThickness + 3.5), handleMat);
  handleR.position.set(-halfW / 2 + 4, 0, 0);
  sashR.add(handleR);
  pivotR.add(sashR);
  group.add(pivotR);

  const transom = new THREE.Mesh(new THREE.BoxGeometry(width, 3, frameDepth * 0.7), frameMat);
  transom.position.y = height * 0.2;
  transom.castShadow = castShadow;
  group.add(transom);

  _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow, sillMat);
}

function _buildWindowFullWall(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);
  _addOuterFrame(group, width, height, frameThick * 0.4, frameDepth, frameMat, castShadow);
}

function _buildWindowCasement(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow, sillMat, handleMat, isOpen, hasEntities) {
  const pivot = new THREE.Group();
  pivot.position.set(-width / 2, 0, 0);
  pivot.rotation.y = isOpen ? Math.PI / 4 : (hasEntities ? 0 : Math.PI / 10);
  pivot.userData = { type: 'window-pivot' };

  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.position.x = width / 2;
  pane.receiveShadow = true;
  pivot.add(pane);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(3, height, 4), frameMat);
  sash.position.x = width;
  sash.castShadow = castShadow;
  pivot.add(sash);

  const latch = new THREE.Mesh(new THREE.BoxGeometry(2, 8, glassThickness + 3.5), handleMat);
  latch.position.set(width - 4, 0, 0);
  pivot.add(latch);

  group.add(pivot);
  _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow, sillMat);
}

function _buildWindowCustom(group, width, height, glassThickness, glassMat) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);
}
