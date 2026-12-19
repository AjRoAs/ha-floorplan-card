import * as THREE from 'three';
import { DIMENSIONS, COLORS } from '../../constants.js';
import { getItemEntities } from '../../utils/configResolver.js';
import { getOpeningState } from '../../utils/floorplanLogic.js';

/**
 * Leaf rotation around a hinge pivot (radians, Three.js Y axis).
 * Matches the 2D symbol convention: swing 'in' opens towards local -z (2D -y), 'out' towards +z;
 * fully open = 90°, locked = 0° (firmly shut), closed keeps a 10° hint of the swing side.
 * rotation.y = θ maps the leaf axis (±1, 0, 0) to (±cos θ, 0, ∓sin θ).
 */
export function doorLeafAngle(isRightHinge, swingOut, isOpen, isLocked = false) {
  if (isLocked) return 0;
  const sign = (swingOut ? -1 : 1) * (isRightHinge ? -1 : 1);
  return sign * (isOpen ? Math.PI / 2 : Math.PI / 18);
}

function _applyOpeningStatusLed(ledMesh, state) {
  if (!ledMesh?.material) return;
  const hex = state === 'open' ? 0xf59e0b : state === 'locked' ? 0x22c55e : 0x64748b;
  const active = state === 'open' || state === 'locked';
  ledMesh.material.color.setHex(hex);
  if (ledMesh.material.emissive) {
    ledMesh.material.emissive.setHex(active ? hex : 0x000000);
    ledMesh.material.emissiveIntensity = active ? 1.1 : 0;
  }
}

export function buildDoors(view, WALL_HEIGHT, WALL_THICKNESS, floorConfig = null, yOffset = 0, opacity = 1.0, floorIndex = 0) {
  const doors = (floorConfig || view.config).doors;
  if (!doors?.length) return;

  const transparent = opacity < 1;
  const sharedFrameMat = new THREE.MeshStandardMaterial({
    color: COLORS.DOOR_FRAME,
    roughness: 0.65,
    metalness: 0.05,
    transparent,
    opacity,
  });
  const sharedLeafMat = new THREE.MeshStandardMaterial({
    color: COLORS.DOOR_LEAF,
    roughness: 0.55,
    metalness: 0.05,
    transparent,
    opacity,
  });

  doors.forEach((door, doorIndex) => {
    const width = door.w || DIMENSIONS.DOOR_WIDTH;
    const height = door.h || DIMENSIONS.DOOR_HEIGHT;
    const depth = DIMENSIONS.DOOR_DEPTH;
    const frameThick = DIMENSIONS.DOOR_FRAME_THICKNESS;
    const frameDepth = WALL_THICKNESS + 2;

    const rotDeg = door.rot || 0;
    const rotRad = (rotDeg * Math.PI) / 180;
    const offset = typeof door.offset === 'number' ? door.offset : 0;
    const swingOut = door.swing === 'out';
    const opening = getOpeningState(door, view.entities);
    const isOpen = opening.isOpen;
    const isLocked = opening.isLocked;
    const doorEntities = getItemEntities(door);
    const doorType = door.door_type || 'single';

    const grp = new THREE.Group();
    grp.position.set(
      door.x + Math.cos(rotRad) * offset,
      yOffset,
      door.z + Math.sin(rotRad) * offset
    );
    // Match windows.js & 2D SVG rotation convention for all angles (0-360°)
    grp.rotation.y = -rotRad;
    grp.userData = {
      type: 'door',
      doorIndex,
      floorIndex,
      doorType,
      doorWidth: width,
      doorDepth: depth,
      entities: doorEntities,
      swing: door.swing,
    };

    const top = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), sharedFrameMat);
    top.position.set(0, height + frameThick / 2, 0);
    top.castShadow = !transparent;
    top.receiveShadow = true;
    grp.add(top);

    const p1 = new THREE.Mesh(new THREE.BoxGeometry(frameThick, height, frameDepth), sharedFrameMat);
    p1.position.set(-width / 2 - frameThick / 2, height / 2, 0);
    p1.castShadow = !transparent;
    p1.receiveShadow = true;
    grp.add(p1);

    const p2 = p1.clone();
    p2.position.set(width / 2 + frameThick / 2, height / 2, 0);
    grp.add(p2);

    // Subtle floor threshold strip
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(width + frameThick * 2, 1.4, frameDepth + 2),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.45, transparent, opacity })
    );
    threshold.position.set(0, 0.7, 0);
    threshold.receiveShadow = true;
    grp.add(threshold);

    // Status LED bar on top header when linked to HA entities (open / closed / locked)
    if (doorEntities.length > 0) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.25,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(Math.min(28, width * 0.35), 2.8, frameDepth + 2.5), ledMat);
      led.position.set(0, height + frameThick / 2, 0);
      led.userData = { type: 'opening-status-led' };
      _applyOpeningStatusLed(led, opening.state);
      grp.add(led);
    }

    const panelTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(COLORS.DOOR_LEAF).multiplyScalar(0.84),
      roughness: 0.65,
      transparent,
      opacity,
    });

    switch (doorType) {
      case 'double':     _buildDoorDouble(grp, width, height, depth, swingOut, isOpen, isLocked, sharedLeafMat, panelTrimMat, !transparent); break;
      case 'swing-both': _buildDoorSwingBoth(grp, width, height, depth, swingOut, isOpen, isLocked, sharedLeafMat, panelTrimMat, !transparent); break;
      case 'folding':    _buildDoorFolding(grp, width, height, depth, isOpen, sharedLeafMat, !transparent); break;
      case 'sliding':    _buildDoorSliding(grp, width, height, depth, isOpen, sharedLeafMat, panelTrimMat, !transparent); break;
      case 'custom':     _buildDoorCustom(grp, width, height, depth, opacity); break;
      default:           _buildDoorSingle(grp, width, height, depth, swingOut, isOpen, isLocked, sharedLeafMat, panelTrimMat, !transparent); break;
    }

    view.modelGroup.add(grp);
    view.meshes.push(grp);
  });
}

function _addDoorPanelDetails(pivot, centerX, leafW, height, depth, trimMat) {
  if (leafW < 28 || height < 80) return;
  const insetW = leafW * 0.66;
  const upperH = height * 0.34;
  const lowerH = height * 0.28;
  const zOff = depth / 2 + 0.35;
  for (const side of [1, -1]) {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(insetW, upperH, 0.7), trimMat);
    upper.position.set(centerX, height * 0.7, side * zOff);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(insetW, lowerH, 0.7), trimMat);
    lower.position.set(centerX, height * 0.26, side * zOff);
    pivot.add(upper, lower);
  }
}

function _addDoorHandle(pivot, xPos, height, depth) {
  const handleMat = new THREE.MeshStandardMaterial({ color: COLORS.DOOR_HANDLE, roughness: 0.25, metalness: 0.78 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.65 });
  const handleY = Math.min(height * 0.48, 100);
  for (const side of [1, -1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(3.5, 13, 1.2), plateMat);
    plate.position.set(xPos, handleY, side * (depth / 2 + 0.6));
    const lever = new THREE.Mesh(new THREE.BoxGeometry(10, 2, 2.6), handleMat);
    lever.position.set(xPos - (xPos > 0 ? 3 : -3), handleY + 1.5, side * (depth / 2 + 2.2));
    pivot.add(plate, lever);
  }
}

function _buildDoorSingle(grp, width, height, depth, swingOut, isOpen, isLocked, leafMat, trimMat, castShadow) {
  const pivot = new THREE.Group();
  pivot.position.set(-width / 2, 0, 0);
  pivot.userData = { type: 'door-pivot', side: 'left' };

  const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), leafMat);
  doorM.position.set(width / 2, height / 2, 0);
  doorM.castShadow = castShadow;
  doorM.receiveShadow = true;
  pivot.add(doorM);
  _addDoorPanelDetails(pivot, width / 2, width, height, depth, trimMat);
  _addDoorHandle(pivot, width - 10, height, depth);

  pivot.rotation.y = doorLeafAngle(false, swingOut, isOpen, isLocked);

  grp.add(pivot);
}

function _buildDoorDouble(grp, width, height, depth, swingOut, isOpen, isLocked, leafMat, trimMat, castShadow) {
  const halfW = width / 2;

  const pivotL = new THREE.Group();
  pivotL.position.set(-width / 2, 0, 0);
  pivotL.userData = { type: 'door-pivot', side: 'left' };
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, depth), leafMat);
  doorL.position.set(halfW / 2, height / 2, 0);
  doorL.castShadow = castShadow;
  doorL.receiveShadow = true;
  pivotL.add(doorL);
  _addDoorPanelDetails(pivotL, halfW / 2, halfW, height, depth, trimMat);
  _addDoorHandle(pivotL, halfW - 8, height, depth);
  pivotL.rotation.y = doorLeafAngle(false, swingOut, isOpen, isLocked);
  grp.add(pivotL);

  const pivotR = new THREE.Group();
  pivotR.position.set(width / 2, 0, 0);
  pivotR.userData = { type: 'door-pivot', side: 'right' };
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, depth), leafMat);
  doorR.position.set(-halfW / 2, height / 2, 0);
  doorR.castShadow = castShadow;
  doorR.receiveShadow = true;
  pivotR.add(doorR);
  _addDoorPanelDetails(pivotR, -halfW / 2, halfW, height, depth, trimMat);
  _addDoorHandle(pivotR, -halfW + 8, height, depth);
  pivotR.rotation.y = doorLeafAngle(true, swingOut, isOpen, isLocked);
  grp.add(pivotR);
}

function _buildDoorSwingBoth(grp, width, height, depth, swingOut, isOpen, isLocked, leafMat, trimMat, castShadow) {
  _buildDoorSingle(grp, width, height, depth, swingOut, isOpen, isLocked, leafMat, trimMat, castShadow);
}

function _buildDoorFolding(grp, width, height, depth, isOpen, leafMat, castShadow) {
  const panels = 4;
  const panelW = width / panels;
  const panelGeom = new THREE.BoxGeometry(panelW, height, depth);

  for (let i = 0; i < panels; i++) {
    const panel = new THREE.Mesh(panelGeom, leafMat);
    panel.castShadow = castShadow;
    panel.receiveShadow = true;
    panel.userData = { type: 'door-folding-panel', panelIndex: i, panels, panelW };
    if (isOpen) {
      panel.position.set(-width / 2 + panelW / 2, height / 2, i * (depth + 1));
    } else {
      panel.position.set(-width / 2 + panelW / 2 + i * panelW, height / 2, i % 2 === 0 ? 0 : depth);
    }
    grp.add(panel);
  }
}

function _buildDoorSliding(grp, width, height, depth, isOpen, leafMat, trimMat, castShadow) {
  const panelGrp = new THREE.Group();
  panelGrp.position.set(isOpen ? width / 2 : 0, height / 2, 0);
  panelGrp.userData = { type: 'door-sliding-panel' };
  const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), leafMat);
  doorM.castShadow = castShadow;
  doorM.receiveShadow = true;
  panelGrp.add(doorM);
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 18, depth + 2),
    new THREE.MeshStandardMaterial({ color: COLORS.DOOR_HANDLE, roughness: 0.25, metalness: 0.78 })
  );
  handle.position.set(-width / 2 + 8, 0, 0);
  panelGrp.add(handle);
  grp.add(panelGrp);
}

function _buildDoorCustom(grp, width, height, depth, opacity) {
  const mat = new THREE.MeshStandardMaterial({
    color: COLORS.DOOR_LEAF,
    transparent: true,
    opacity: 0.5 * opacity,
  });
  const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
  doorM.position.set(0, height / 2, 0);
  doorM.castShadow = opacity >= 1;
  doorM.receiveShadow = true;
  grp.add(doorM);
}
