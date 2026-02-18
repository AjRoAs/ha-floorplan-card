/**
 * CameraManager — Camera centering, orbit constraints, and smooth transitions.
 *
 * Extracted from FloorplanView3D to reduce file size.
 * All functions receive the view instance to access shared state.
 */

import * as THREE from 'three';
import { DIMENSIONS } from '../constants.js';

/**
 * Center the camera and modelGroup based on the floorplan bounds.
 * Computes model center, offsets the modelGroup, and stores bounds for orbit constraint.
 *
 * @param {object} view - FloorplanView3D instance
 */
export function centerCamera(view) {
  if (!view.config || !view.config.rooms || view.config.rooms.length === 0) return;

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

  view.config.rooms.forEach(room => {
    room.points.forEach(p => {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minZ) minZ = p[1];
      if (p[1] > maxZ) maxZ = p[1];
    });
  });

  if (minX === Infinity) return;

  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const width = maxX - minX;
  const depth = maxZ - minZ;

  view._modelCenterX = centerX;
  view._modelCenterZ = centerZ;
  if (view.modelGroup) {
    const offset = DIMENSIONS.MODEL_3D.OFFSET;
    view.modelGroup.position.set(
      -centerX + offset.x,
      offset.y,
      -centerZ + offset.z
    );
  }

  view.modelBounds = {
    centerX: 0,
    centerZ: 0,
    width,
    depth,
    minX: -width / 2,
    maxX: width / 2,
    minZ: -depth / 2,
    maxZ: depth / 2,
    radiusX: (width / 2) + DIMENSIONS.MODEL_3D.ELLIPSE_PADDING,
    radiusZ: (depth / 2) + DIMENSIONS.MODEL_3D.ELLIPSE_PADDING
  };

  view.targetLookAt = new THREE.Vector3(0, 0, 0);

  if (view.controls && !view.sceneReady) {
    view.controls.target.copy(view.targetLookAt);
    view.controls.update();
    view.sceneReady = true;
  }
}

/**
 * Constrain camera position to an elliptical orbit matching model dimensions.
 * Projects the camera back to the ellipse boundary if it moves outside.
 *
 * @param {object} view - FloorplanView3D instance
 */
export function constrainCameraToEllipse(view) {
  if (!view.modelBounds || !view.camera || !view.controls) return;

  const { centerX, centerZ, radiusX, radiusZ } = view.modelBounds;
  const camPos = view.camera.position;
  const target = view.controls.target;

  const cameraDistance = camPos.distanceTo(target);

  const baseDistance = DIMENSIONS.CAMERA_3D.ORBIT_BASE_DISTANCE;
  const distanceScale = Math.max(1, cameraDistance / baseDistance);

  const scaledRadiusX = radiusX * distanceScale;
  const scaledRadiusZ = radiusZ * distanceScale;

  const relX = camPos.x - centerX;
  const relZ = camPos.z - centerZ;

  const ellipseDistance = Math.sqrt(
    Math.pow(relX / scaledRadiusX, 2) + Math.pow(relZ / scaledRadiusZ, 2)
  );

  if (ellipseDistance > 1) {
    const scale = 1 / ellipseDistance;
    camPos.x = centerX + (relX * scale);
    camPos.z = centerZ + (relZ * scale);
  }
}

/**
 * Run one frame of camera smooth transition (zoom, lookAt, position lerp).
 *
 * @param {object} view - FloorplanView3D instance
 * @returns {boolean} true if a transition is currently active
 */
export function updateCameraTransition(view) {
  if (!view.controls) return false;

  const F = DIMENSIONS.ENTITIES_3D.SMOOTH_TRANSITION_FACTOR;

  const targetDist = view.targetLookAt ? view.controls.target.distanceTo(view.targetLookAt) : 0;
  const cameraDist = view.targetCameraPosition && view.camera
    ? view.targetCameraPosition.distanceTo(view.camera.position) : 0;
  const zoomDist = view.camera ? Math.abs(view.camera.zoom - view.targetZoom) : 0;
  const isTransitioning = (view.targetLookAt && targetDist > 2)
    || (view.targetCameraPosition && cameraDist > 2)
    || (view._zoomTransitioning && zoomDist > 0.01);

  // Zoom (always runs, independent of position transition)
  if (view.camera) {
    if (view._zoomTransitioning && zoomDist > 0.01) {
      view.camera.zoom += (view.targetZoom - view.camera.zoom) * F;
      view.camera.updateProjectionMatrix();
    } else {
      if (view._zoomTransitioning) view._zoomTransitioning = false;
      view.targetZoom = view.camera.zoom;
    }
  }

  if (isTransitioning) {
    view.controls.enabled = false;

    if (view.targetLookAt) {
      const dist = view.controls.target.distanceTo(view.targetLookAt);
      if (dist > 2) {
        view.controls.target.lerp(view.targetLookAt, F);
      } else {
        view.controls.target.copy(view.targetLookAt);
        view.targetLookAt = null;
      }
    }
    if (view.targetCameraPosition && view.camera) {
      const dp = view.targetCameraPosition.distanceTo(view.camera.position);
      if (dp > 2) {
        view.camera.position.lerp(view.targetCameraPosition, F);
      } else {
        view.camera.position.copy(view.targetCameraPosition);
        view.targetCameraPosition = null;
      }
    }
    view._wasTransitioning = true;
  } else {
    if (view._wasTransitioning) {
      view._wasTransitioning = false;

      if (view.targetLookAt) {
        view.controls.target.copy(view.targetLookAt);
        view.targetLookAt = null;
      }
      if (view.targetCameraPosition) {
        view.camera.position.copy(view.targetCameraPosition);
        view.targetCameraPosition = null;
      }

      view.controls.target0 = view.controls.target.clone();
      view.controls.position0 = view.camera.position.clone();
      view.controls.zoom0 = view.camera.zoom;
      view.controls.reset();
    }
    if (!view.controls.enabled) view.controls.enabled = true;
    view.controls.update();
  }

  return isTransitioning;
}
