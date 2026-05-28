import * as THREE from 'three';
import { DIMENSIONS, COLORS } from '../../constants.js';
import { getItemEntities } from '../../utils/configResolver.js';
import { isDoorOpen } from '../../utils/floorplanLogic.js';

export function buildDoors(view, WALL_HEIGHT, WALL_THICKNESS, floorConfig = null, yOffset = 0, opacity = 1.0) {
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

function _buildDoorDouble(grp, width, height, depth, swingOut, isOpen) {
  const halfW = width / 2;
  const leafMat = new THREE.MeshStandardMaterial({ color: COLORS.DOOR_LEAF });

  const pivotL = new THREE.Group();
  pivotL.position.set(-width / 2, 0, 0);
  pivotL.userData = { type: 'door-pivot' };
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, depth), leafMat);
  doorL.position.set(halfW / 2, height / 2, 0);
  doorL.castShadow = true;
  doorL.receiveShadow = true;
  pivotL.add(doorL);
  pivotL.rotation.y = isOpen ? (swingOut ? Math.PI / 2 : -Math.PI / 2) : (swingOut ? Math.PI / 6 : -Math.PI / 6);
  grp.add(pivotL);

  const pivotR = new THREE.Group();
  pivotR.position.set(width / 2, 0, 0);
  pivotR.userData = { type: 'door-pivot' };
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, depth), leafMat);
  doorR.position.set(-halfW / 2, height / 2, 0);
  doorR.castShadow = true;
  doorR.receiveShadow = true;
  pivotR.add(doorR);
  pivotR.rotation.y = isOpen ? (swingOut ? -Math.PI / 2 : Math.PI / 2) : (swingOut ? -Math.PI / 6 : Math.PI / 6);
  grp.add(pivotR);
}

function _buildDoorSwingBoth(grp, width, height, depth, swingOut, isOpen) {
  _buildDoorSingle(grp, width, height, depth, swingOut, isOpen);
}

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
      panel.position.set(-width / 2 + panelW / 2, height / 2, i * (depth + 1));
    } else {
      panel.position.set(-width / 2 + panelW / 2 + i * panelW, height / 2, i % 2 === 0 ? 0 : depth);
    }
    grp.add(panel);
  }
}

function _buildDoorSliding(grp, width, height, depth, isOpen) {
  const leafMat = new THREE.MeshStandardMaterial({ color: COLORS.DOOR_LEAF });
  const doorM = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), leafMat);
  doorM.position.set(isOpen ? width / 2 : 0, height / 2, 0);
  doorM.castShadow = true;
  doorM.receiveShadow = true;
  grp.add(doorM);
}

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
