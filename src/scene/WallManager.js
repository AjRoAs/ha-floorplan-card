/**
 * WallManager — Ultra-fast wall obstruction transparency via shared material swaps.
 *
 * Swaps between pre-compiled shared materials (opaque / fade / dim / inactive)
 * with zero `material.needsUpdate = true` calls and zero shader recompilations.
 * Walls stay crisp and opaque at normal isometric angles (0°–55°) and fade
 * smoothly only when looking almost straight down (>55°) or focusing a room.
 */

import * as THREE from 'three';
import { DIMENSIONS } from '../constants.js';

const _wallCenter = new THREE.Vector3();
const _roomCenter = new THREE.Vector3();

function _setWallMode(wall, wallMat, capMat) {
  if (wall.material !== wallMat) {
    wall.material = wallMat;
  }
  const cap = wall.userData.topCap;
  if (cap && capMat && cap.material !== capMat) {
    cap.material = capMat;
  }
}

/**
 * Update wall materials based on camera angle and room selection.
 *
 * @param {object} view - FloorplanView3D instance
 */
export function updateWallObstructions(view) {
  if (!view.config || !view.camera || !view.controls || !view._wallMaterials) return;

  const walls = view._wallMeshes;
  if (!walls || !walls.length) return;

  const mats = view._wallMaterials;
  const target = view.controls.target;
  const camPos = view.camera.position;

  if (!view.selectedRoomId) {
    const dy = camPos.y - target.y;
    const horizDist = Math.hypot(camPos.x - target.x, camPos.z - target.z) || 1;
    const elevationDeg = Math.max(0, Math.min(90, (Math.atan2(dy, horizDist) * 180) / Math.PI));

    // Keep walls solid opaque at normal isometric orbit angles (zero alpha overdraw!)
    // Fade smoothly only in near-top-down views (>55° elevation)
    if (elevationDeg <= 55) {
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if ((w.userData.baseOpacity ?? 1) < 1) {
          _setWallMode(w, mats.inactive, null);
        } else {
          _setWallMode(w, mats.opaque, mats.capOpaque);
        }
      }
    } else {
      const t = (elevationDeg - 55) / 35; // 0..1 from 55° to 90°
      const fadeOpacity = Math.max(0.3, 1 - t * 0.65);
      mats.fade.opacity = fadeOpacity;
      mats.capFade.opacity = fadeOpacity;
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if ((w.userData.baseOpacity ?? 1) < 1) {
          _setWallMode(w, mats.inactive, null);
        } else {
          _setWallMode(w, mats.fade, mats.capFade);
        }
      }
    }
    return;
  }

  const baseRoom = view._roomMap?.get(view.selectedRoomId);
  if (!baseRoom?.center) return;

  const floorElev = view.config?.elevation ?? 0;
  _roomCenter.set(
    baseRoom.center.x - (view._modelCenterX || 0),
    floorElev + DIMENSIONS.WALL_HEIGHT * 0.5,
    baseRoom.center.z - (view._modelCenterZ || 0)
  );
  const distCenter = camPos.distanceTo(_roomCenter);

  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const baseOp = w.userData.baseOpacity ?? 1;
    const belongsToRoom = w.userData.roomIds
      ? w.userData.roomIds.has(view.selectedRoomId)
      : w.userData.id === view.selectedRoomId;

    if (belongsToRoom && baseOp >= 1) {
      _wallCenter.copy(w.geometry.boundingSphere.center).applyMatrix4(w.matrixWorld);
      const distWall = camPos.distanceTo(_wallCenter);
      if (distWall < distCenter - 2) {
        _setWallMode(w, mats.dim, mats.capDim);
      } else {
        _setWallMode(w, mats.opaque, mats.capOpaque);
      }
    } else {
      _setWallMode(w, mats.dim, mats.capDim);
    }
  }
}
