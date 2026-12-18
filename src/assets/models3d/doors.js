import * as THREE from 'three';
import { DIMENSIONS, COLORS } from '../../constants.js';
import { getItemEntities } from '../../utils/configResolver.js';
import { isDoorOpen } from '../../utils/floorplanLogic.js';

/**
 * Leaf rotation around a hinge pivot (radians, Three.js Y axis).
 * Matches the 2D symbol convention: swing 'in' opens towards local -z (2D -y), 'out' towards +z;
 * fully open = 90°, closed keeps a 10° hint of the swing side.
 * rotation.y = θ maps the leaf axis (±1, 0, 0) to (±cos θ, 0, ∓sin θ).
 */
export function doorLeafAngle(isRightHinge, swingOut, isOpen) {
  const sign = (swingOut ? -1 : 1) * (isRightHinge ? -1 : 1);
  return sign * (isOpen ? Math.PI / 2 : Math.PI / 18);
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
    const isOpen = isDoorOpen(door, view.entities);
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

    switch (doorType) {
      case 'double':     _buildDoorDouble(grp, width, height, depth, swingOut, isOpen, sharedLeafMat, !transparent); break;
      case 'swing-both': _buildDoorSwingBoth(grp, width, height, depth, swingOut, isOpen, sharedLeafMat, !transparent); break;
      case 'folding':    _buildDoorFolding(grp, width, height, depth, isOpen, sharedLeafMat, !transparent); break;
      case 'sliding':    _buildDoorSliding(grp, width, height, depth, isOpen, sharedLeafMat, !transparent); break;
      case 'custom':     _buildDoorCustom(grp, width, height, depth, opacity); break;
      default:           _buildDoorSingle(grp, width, height, depth, swingOut, isOpen, sharedLeafMat, !transparent); break;
    }

    view.modelGroup.add(grp);
    view.meshes.push(grp);
  });
}

function _buildDoorSingle(grp, width, height, depth, swingOut, isOpen, leafMat, castShadow) {
  const pivot = new THREE.Group();
  pivot.position.set(-width / 2, 0, 0);
  pivot.userData = { type: 'door-pivot', side: 'left' };

  const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), leafMat);
  doorM.position.set(width / 2, height / 2, 0);
  doorM.castShadow = castShadow;
  doorM.receiveShadow = true;
  pivot.add(doorM);

  pivot.rotation.y = doorLeafAngle(false, swingOut, isOpen);

  grp.add(pivot);
}

function _buildDoorDouble(grp, width, height, depth, swingOut, isOpen, leafMat, castShadow) {
  const halfW = width / 2;

  const pivotL = new THREE.Group();
  pivotL.position.set(-width / 2, 0, 0);
  pivotL.userData = { type: 'door-pivot', side: 'left' };
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, depth), leafMat);
  doorL.position.set(halfW / 2, height / 2, 0);
  doorL.castShadow = castShadow;
  doorL.receiveShadow = true;
  pivotL.add(doorL);
  pivotL.rotation.y = doorLeafAngle(false, swingOut, isOpen);
  grp.add(pivotL);

  const pivotR = new THREE.Group();
  pivotR.position.set(width / 2, 0, 0);
  pivotR.userData = { type: 'door-pivot', side: 'right' };
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, depth), leafMat);
  doorR.position.set(-halfW / 2, height / 2, 0);
  doorR.castShadow = castShadow;
  doorR.receiveShadow = true;
  pivotR.add(doorR);
  pivotR.rotation.y = doorLeafAngle(true, swingOut, isOpen);
  grp.add(pivotR);
}

function _buildDoorSwingBoth(grp, width, height, depth, swingOut, isOpen, leafMat, castShadow) {
  _buildDoorSingle(grp, width, height, depth, swingOut, isOpen, leafMat, castShadow);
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

function _buildDoorSliding(grp, width, height, depth, isOpen, leafMat, castShadow) {
  const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), leafMat);
  doorM.position.set(isOpen ? width / 2 : 0, height / 2, 0);
  doorM.castShadow = castShadow;
  doorM.receiveShadow = true;
  doorM.userData = { type: 'door-sliding-panel' };
  grp.add(doorM);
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
