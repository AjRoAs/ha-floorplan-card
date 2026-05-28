import * as THREE from 'three';
import { DIMENSIONS, COLORS } from '../../constants.js';
import { resolveWindowConfig } from '../../utils/configResolver.js';

export function buildWindows(view, WALL_THICKNESS, floorConfig = null, yOffset = 0) {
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
    group.rotation.y = -((win.rot || 0) * Math.PI) / 180;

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

function _buildWindowSliding(group, width, height, glassThickness, frameThick, frameDepth) {
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.WINDOW_GLASS, transparent: true,
    opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
    roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });
  const halfW = width / 2;
  const mullionW = 3;

  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(halfW - mullionW / 2, height, glassThickness), glassMat);
  leftPane.position.x = -halfW / 2;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(halfW - mullionW / 2, height, glassThickness), glassMat);
  rightPane.position.x = halfW / 2;
  rightPane.position.z = glassThickness;
  rightPane.receiveShadow = true;
  group.add(rightPane);

  const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  mullion.castShadow = true;
  mullion.receiveShadow = true;
  group.add(mullion);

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

function _buildWindowPictureDouble(group, width, height, glassThickness, frameThick, frameDepth) {
  const thickFrame = frameThick * 1.5;
  const mullionW = 4;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.WINDOW_GLASS, transparent: true,
    opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
    roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });

  const halfW = (width - mullionW) / 2;
  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, glassThickness), glassMat);
  leftPane.position.x = -(halfW + mullionW) / 2;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, glassThickness), glassMat);
  rightPane.position.x = (halfW + mullionW) / 2;
  rightPane.receiveShadow = true;
  group.add(rightPane);

  const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  mullion.castShadow = true;
  mullion.receiveShadow = true;
  group.add(mullion);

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

  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(paneW, height, glassThickness), glassMat);
  leftPane.position.x = -paneW - mullionW;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  const centerPane = new THREE.Mesh(new THREE.BoxGeometry(paneW, height, glassThickness), glassMat);
  centerPane.receiveShadow = true;
  group.add(centerPane);

  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(paneW, height, glassThickness), glassMat);
  rightPane.position.x = paneW + mullionW;
  rightPane.receiveShadow = true;
  group.add(rightPane);

  const m1 = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  m1.position.x = -(paneW / 2 + mullionW / 2);
  m1.castShadow = true;
  m1.receiveShadow = true;
  group.add(m1);

  const m2 = m1.clone();
  m2.position.x = paneW / 2 + mullionW / 2;
  group.add(m2);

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

function _buildWindowFrench(group, width, height, glassThickness, frameThick, frameDepth) {
  const mullionW = 4;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.WINDOW_GLASS, transparent: true,
    opacity: DIMENSIONS.ENTITIES_3D.WINDOW_GLASS_OPACITY,
    roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.WINDOW_FRAME });

  const halfW = (width - mullionW) / 2;
  const leftPane = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, glassThickness), glassMat);
  leftPane.position.x = -(halfW + mullionW) / 2;
  leftPane.receiveShadow = true;
  group.add(leftPane);

  const rightPane = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, glassThickness), glassMat);
  rightPane.position.x = (halfW + mullionW) / 2;
  rightPane.receiveShadow = true;
  group.add(rightPane);

  const mullion = new THREE.Mesh(new THREE.BoxGeometry(mullionW, height, frameDepth), frameMat);
  mullion.castShadow = true;
  mullion.receiveShadow = true;
  group.add(mullion);

  const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), frameMat);
  top.position.y = height / 2 + frameThick / 2;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const botThick = frameThick * 2;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, botThick, frameDepth), frameMat);
  bot.position.y = -height / 2 - botThick / 2;
  bot.castShadow = true;
  bot.receiveShadow = true;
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

function _buildWindowCasement(group, width, height, glassThickness, frameThick, frameDepth) {
  _buildWindowStandard(group, width, height, glassThickness, frameThick, frameDepth);
}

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
