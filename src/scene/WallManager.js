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
    const dxCam = camPos.x - target.x;
    const dzCam = camPos.z - target.z;
    const horizDist = Math.hypot(dxCam, dzCam) || 1;
    const elevationDeg = Math.max(0, Math.min(90, (Math.atan2(dy, horizDist) * 180) / Math.PI));

    // Normalized horizontal vector pointing from model center toward camera
    const camDirX = dxCam / horizDist;
    const camDirZ = dzCam / horizDist;

    if (elevationDeg <= 65) {
      // Smart architectural cutaway: exterior walls between camera and interior become
      // clean translucent frosted glass (works for any wall angle!), while back & interior walls stay solid.
      const frontOpacity = Math.max(0.18, Math.min(0.32, 0.18 + (elevationDeg / 65) * 0.14));
      if (mats.frontCutaway) mats.frontCutaway.opacity = frontOpacity;
      if (mats.capFront) mats.capFront.opacity = Math.min(0.55, frontOpacity + 0.18);

      const frontMat = mats.frontCutaway || mats.fade;
      const frontCap = mats.capFront || mats.capFade;

      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if ((w.userData.baseOpacity ?? 1) < 1) {
          _setWallMode(w, mats.inactive, null);
          continue;
        }
        const isInterior = (w.userData.roomIds?.size ?? 1) > 1;
        if (isInterior) {
          _setWallMode(w, mats.opaque, mats.capOpaque);
          continue;
        }
        // Compute world-space wall midpoint relative to target
        _wallCenter.copy(w.geometry.boundingSphere.center).applyMatrix4(w.matrixWorld);
        const relX = _wallCenter.x - target.x;
        const relZ = _wallCenter.z - target.z;
        const dotTowardCam = relX * camDirX + relZ * camDirZ;

        // Exterior walls closer to the camera than the plan center become translucent
        if (dotTowardCam > 25) {
          _setWallMode(w, frontMat, frontCap);
        } else {
          _setWallMode(w, mats.opaque, mats.capOpaque);
        }
      }
    } else {
      // Near top-down view (>65°): smoothly fade all walls so the floorplan reads cleanly
      const t = (elevationDeg - 65) / 25; // 0..1 from 65° to 90°
      const fadeOpacity = Math.max(0.28, 0.72 - t * 0.44);
      mats.fade.opacity = fadeOpacity;
      mats.capFade.opacity = Math.min(0.85, fadeOpacity + 0.16);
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
