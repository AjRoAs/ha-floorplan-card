import * as THREE from 'three';
import { DIMENSIONS, COLORS } from '../../constants.js';
import { resolveWindowConfig } from '../../utils/configResolver.js';
import { getProjectedDist } from '../../utils/helpers.js';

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

function _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow) {
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), frameMat);
  top.position.y = height / 2 + frameThick / 2;
  top.castShadow = castShadow;
  top.receiveShadow = true;
  group.add(top);

  const bot = top.clone();
  bot.position.y = -height / 2 - frameThick / 2;
  group.add(bot);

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

export function buildWindows(view, WALL_THICKNESS, floorConfig = null, yOffset = 0, opacity = 1.0) {
  const cfg = floorConfig || view.config;
  const windows = cfg.windows;
  if (!windows?.length) return;

  const castShadow = opacity >= 1;
  const glassMat = new THREE.MeshStandardMaterial({
    color: COLORS.WINDOW_GLASS,
    transparent: true,
    opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY * opacity,
    roughness: 0.12,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: COLORS.WINDOW_FRAME,
    roughness: 0.5,
    metalness: 0.2,
    transparent: opacity < 1,
    opacity,
  });

  windows.forEach((win) => {
    const wallLen = _findHostWallLength(win, cfg.rooms);
    const resolvedWin = resolveWindowConfig(win, wallLen, DIMENSIONS.WALL_HEIGHT);
    const width = resolvedWin.w;
    const height = resolvedWin.h;
    const glassThickness = 2;
    const frameDepth = WALL_THICKNESS + 4;
    const frameThick = 5;

    const group = new THREE.Group();
    const y = resolvedWin.y;
    group.position.set(win.x, yOffset + y + height / 2, win.z);
    group.rotation.y = -((win.rot || 0) * Math.PI) / 180;

    const winType = resolvedWin.window_type || 'standard';
    switch (winType) {
      case 'sliding':
        _buildWindowSliding(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow);
        break;
      case 'picture':
        _buildWindowPicture(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow);
        break;
      case 'picture-double':
        _buildWindowMultiPane(group, width, height, glassThickness, frameThick, frameDepth, 2, glassMat, frameMat, castShadow);
        break;
      case 'picture-triple':
        _buildWindowMultiPane(group, width, height, glassThickness, frameThick, frameDepth, 3, glassMat, frameMat, castShadow);
        break;
      case 'french':
        _buildWindowFrench(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow);
        break;
      case 'full-wall':
        _buildWindowFullWall(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow);
        break;
      case 'casement':
        _buildWindowCasement(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow);
        break;
      case 'custom':
        _buildWindowCustom(group, width, height, glassThickness, glassMat);
        break;
      default:
        _buildWindowStandard(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow);
        break;
    }

    view.modelGroup.add(group);
    view.meshes.push(group);
  });
}

function _buildWindowStandard(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);
  _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow);
}

function _buildWindowSliding(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow) {
  const halfW = width / 2;
  const mullionW = 3;

  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(halfW - mullionW / 2, height, glassThickness), glassMat);
  leftPane.position.x = -halfW / 2;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(halfW - mullionW / 2, height, glassThickness), glassMat);
  rightPane.position.set(halfW / 2, 0, glassThickness);
  rightPane.receiveShadow = true;
  group.add(rightPane);

  const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  mullion.castShadow = castShadow;
  mullion.receiveShadow = true;
  group.add(mullion);

  _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow);
}

function _buildWindowPicture(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);
  _addOuterFrame(group, width, height, frameThick * 0.6, frameDepth, frameMat, castShadow);
}

function _buildWindowMultiPane(group, width, height, glassThickness, frameThick, frameDepth, panes, glassMat, frameMat, castShadow) {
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
  _addOuterFrame(group, width, height, frameThick * 0.7, frameDepth, frameMat, castShadow);
}

function _buildWindowFrench(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);

  const mullionW = 3;
  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  centerMullion.castShadow = castShadow;
  group.add(centerMullion);

  const transom = new THREE.Mesh(new THREE.BoxGeometry(width, mullionW, frameDepth * 0.7), frameMat);
  transom.position.y = height * 0.2;
  transom.castShadow = castShadow;
  group.add(transom);

  _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow);
}

function _buildWindowFullWall(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);
  _addOuterFrame(group, width, height, frameThick * 0.4, frameDepth, frameMat, castShadow);
}

function _buildWindowCasement(group, width, height, glassThickness, frameThick, frameDepth, glassMat, frameMat, castShadow) {
  const pivot = new THREE.Group();
  pivot.position.set(-width / 2, 0, 0);
  pivot.rotation.y = Math.PI / 8;

  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.position.x = width / 2;
  pane.receiveShadow = true;
  pivot.add(pane);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(3, height, 4), frameMat);
  sash.position.x = width;
  sash.castShadow = castShadow;
  pivot.add(sash);

  group.add(pivot);
  _addOuterFrame(group, width, height, frameThick, frameDepth, frameMat, castShadow);
}

function _buildWindowCustom(group, width, height, glassThickness, glassMat) {
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, glassThickness), glassMat);
  pane.receiveShadow = true;
  group.add(pane);
}
