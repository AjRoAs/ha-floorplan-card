/**
 * WallManager — Wall obstruction transparency based on camera position.
 *
 * Extracted from FloorplanView3D.updateWallObstructions() to reduce file size.
 */

import * as THREE from 'three';
import { DIMENSIONS } from '../constants.js';

/**
 * Update wall material opacity based on camera angle and room selection.
 *
 * - Free view: walls fade based on camera elevation angle (more top-down = more transparent).
 * - Room selected: walls between camera and selected room fade; other rooms' walls dim.
 * - Uses _lastOpacity tracking to avoid redundant material updates at 60fps.
 *
 * @param {object} view - FloorplanView3D instance
 */
export function updateWallObstructions(view) {
  if (!view.config || !view.meshes.length || !view.camera || !view.controls) return;

  const walls = view.meshes.filter(m => m.userData && m.userData.type === 'wall');
  const opacity = DIMENSIONS.ENTITIES_3D.WALL_OPACITY_DIM;
  const elevationMax = DIMENSIONS.ENTITIES_3D.WALL_OPACITY_ELEVATION_MAX ?? 0.75;

  // Reset all walls to opaque
  walls.forEach(w => {
    const targetOpacity = 1;
    if (!w.userData._lastOpacity || Math.abs(w.userData._lastOpacity - targetOpacity) > 0.01) {
      w.material.opacity = targetOpacity;
      w.material.transparent = false;
      w.material.needsUpdate = true;
      w.userData._lastOpacity = targetOpacity;
    }
  });

  const target = view.controls.target;
  const camPos = view.camera.position;

  if (!view.selectedRoomId) {
    const dy = camPos.y - target.y;
    const horizDist = Math.sqrt((camPos.x - target.x) ** 2 + (camPos.z - target.z) ** 2) || 1;
    const elevationRad = Math.atan2(dy, horizDist);
    const elevationDeg = Math.min(90, elevationRad * 180 / Math.PI);
    const t = (elevationDeg / 90) * elevationMax;
    const wallOpacity = 1 - t;
    if (wallOpacity < 1) {
      walls.forEach(w => {
        if (!w.userData._lastOpacity || Math.abs(w.userData._lastOpacity - wallOpacity) > 0.01) {
          w.material.opacity = wallOpacity;
          w.material.transparent = true;
          w.material.needsUpdate = true;
          w.userData._lastOpacity = wallOpacity;
        }
      });
    }
    return;
  }

  const baseRoom = view._roomMap?.get(view.selectedRoomId);
  if (!baseRoom) return;

  const rCenter = new THREE.Vector3(baseRoom.center.x - view._modelCenterX, 0, baseRoom.center.z - view._modelCenterZ);
  const camPosClone = camPos.clone();

  walls.forEach(w => {
    if (w.userData.id === view.selectedRoomId) {
      if (!w.geometry.boundingSphere) w.geometry.computeBoundingSphere();
      const wallCenter = w.geometry.boundingSphere.center.clone();
      wallCenter.applyMatrix4(w.matrixWorld);
      const distWall = camPosClone.distanceTo(wallCenter);
      const distCenter = camPosClone.distanceTo(rCenter);
      if (distWall < distCenter - 2) {
        if (!w.userData._lastOpacity || Math.abs(w.userData._lastOpacity - opacity) > 0.01) {
          w.material.opacity = opacity;
          w.material.transparent = true;
          w.material.needsUpdate = true;
          w.userData._lastOpacity = opacity;
        }
      }
    } else {
      if (!w.userData._lastOpacity || Math.abs(w.userData._lastOpacity - opacity) > 0.01) {
        w.material.opacity = opacity;
        w.material.transparent = true;
        w.material.needsUpdate = true;
        w.userData._lastOpacity = opacity;
      }
    }
  });
}
