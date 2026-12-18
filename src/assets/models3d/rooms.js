import * as THREE from 'three';
import { DIMENSIONS } from '../../constants.js';
import { getProjectedDist } from '../../utils/helpers.js';
import { resolveWindowConfig } from '../../utils/configResolver.js';

function _segmentKey(a, b, yOffset) {
  const ax = Math.round(a[0]);
  const az = Math.round(a[1]);
  const bx = Math.round(b[0]);
  const bz = Math.round(b[1]);
  const first = ax < bx || (ax === bx && az <= bz) ? `${ax},${az}` : `${bx},${bz}`;
  const second = ax < bx || (ax === bx && az <= bz) ? `${bx},${bz}` : `${ax},${az}`;
  return `${first}|${second}|${Math.round(yOffset)}`;
}

/**
 * Create a tiny palette of shared wall materials for O(1) cutaway switching
 * without per-wall material cloning or WebGL shader recompilations during orbit.
 */
export function ensureWallMaterials(view) {
  if (view._wallMaterials) return view._wallMaterials;
  const wallColor = view.getThemeColors().wall;
  const topCapColor = new THREE.Color(wallColor).multiplyScalar(0.72);
  const dimOp = DIMENSIONS.ENTITIES_3D.WALL_OPACITY_DIM;

  view._wallMaterials = {
    opaque: new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.FrontSide,
    }),
    fade: new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.FrontSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
    dim: new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.FrontSide,
      transparent: true,
      opacity: dimOp,
      depthWrite: false,
    }),
    inactive: new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.FrontSide,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
    capOpaque: new THREE.MeshStandardMaterial({
      color: topCapColor,
      roughness: 0.75,
      metalness: 0.05,
      side: THREE.FrontSide,
    }),
    capFade: new THREE.MeshStandardMaterial({
      color: topCapColor,
      roughness: 0.75,
      metalness: 0.05,
      side: THREE.FrontSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
    capDim: new THREE.MeshStandardMaterial({
      color: topCapColor,
      roughness: 0.75,
      metalness: 0.05,
      side: THREE.FrontSide,
      transparent: true,
      opacity: dimOp,
      depthWrite: false,
    }),
  };

  Object.values(view._wallMaterials).forEach((m) => {
    m.userData = { _sharedWallPalette: true };
  });

  return view._wallMaterials;
}

export function buildCeilingSlab(view, rooms, yPos, opacity) {
  rooms.forEach((room) => {
    if (!room.points?.length) return;
    const shape = new THREE.Shape();
    room.points.forEach((p, i) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));
    const geom = new THREE.ExtrudeGeometry(shape, { depth: DIMENSIONS.FLOOR_THICKNESS, bevelEnabled: false });
    geom.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x888888,
      roughness: 0.9,
      metalness: 0.0,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = yPos;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData = { type: 'ceiling', id: room.id, baseOpacity: opacity };
    view.modelGroup.add(mesh);
    view.meshes.push(mesh);
  });
}

export function buildRoom(
  view,
  room,
  WALL_HEIGHT,
  WALL_THICKNESS,
  FLOOR_THICKNESS,
  yOffset = 0,
  floorConfig = null,
  opacity = 1.0,
  wallSegmentMap = null,
  floorIndex = 0
) {
  if (!room.points || room.points.length < 3) return;
  const cfg = floorConfig || view.config;
  const roomWallHeight = typeof room.height === 'number' && room.height > 0 ? room.height : WALL_HEIGHT;

  const shape = new THREE.Shape();
  room.points.forEach((p, i) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));

  const floorGeom = new THREE.ExtrudeGeometry(shape, { depth: FLOOR_THICKNESS, bevelEnabled: false });
  floorGeom.rotateX(Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: room.color,
    roughness: 0.82,
    metalness: 0.05,
    side: THREE.FrontSide,
    ...(opacity < 1 ? { transparent: true, opacity } : {}),
  });
  const floorMesh = new THREE.Mesh(floorGeom, floorMat);
  floorMesh.position.y = yOffset;
  floorMesh.receiveShadow = true;
  floorMesh.userData = { id: room.id, type: 'floor', floorIndex, baseOpacity: opacity };
  view.modelGroup.add(floorMesh);
  view.meshes.push(floorMesh);

  const themeColors = view.getThemeColors();
  const wallMats = ensureWallMaterials(view);
  const initialWallMat = opacity < 1 ? wallMats.inactive : wallMats.opaque;

  for (let i = 0; i < room.points.length; i++) {
    if (!room.walls.includes(i)) continue;

    const a = room.points[i];
    const b = room.points[(i + 1) % room.points.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    if (length < 1) continue;

    if (wallSegmentMap) {
      const segKey = _segmentKey(a, b, yOffset);
      const existingWall = wallSegmentMap.get(segKey);
      if (existingWall) {
        existingWall.userData.roomIds.add(room.id);
        continue;
      }
    }

    const angle = Math.atan2(dz, dx);

    const wallShape = new THREE.Shape();
    wallShape.moveTo(0, 0);
    wallShape.lineTo(length, 0);
    wallShape.lineTo(length, roomWallHeight);
    wallShape.lineTo(0, roomWallHeight);
    wallShape.lineTo(0, 0);

    if (cfg.windows) {
      cfg.windows.forEach((win) => {
        const d = getProjectedDist(win.x, win.z, a[0], a[1], b[0], b[1]);
        if (d !== null) {
          const resolvedWin = resolveWindowConfig(win, length, roomWallHeight);
          const w = resolvedWin.w;
          const h = resolvedWin.h;
          const y = Math.max(0.5, resolvedWin.y);
          const x0 = Math.max(1, d - w / 2);
          const x1 = Math.min(length - 1, d + w / 2);
          const y1 = Math.min(roomWallHeight - 1, y + h);
          if (x1 - x0 > 2 && y1 - y > 2) {
            const hole = new THREE.Path();
            hole.moveTo(x0, y);
            hole.lineTo(x1, y);
            hole.lineTo(x1, y1);
            hole.lineTo(x0, y1);
            hole.lineTo(x0, y);
            wallShape.holes.push(hole);
          }
        }
      });
    }
    if (cfg.doors) {
      cfg.doors.forEach((door) => {
        const d = getProjectedDist(door.x, door.z, a[0], a[1], b[0], b[1]);
        if (d !== null) {
          const w = door.w || DIMENSIONS.DOOR_WIDTH;
          const h = Math.min(roomWallHeight - 1, door.h || DIMENSIONS.DOOR_HEIGHT);
          const offset = typeof door.offset === 'number' ? door.offset : 0;
          const x0 = Math.max(1, d + offset - w / 2);
          const x1 = Math.min(length - 1, d + offset + w / 2);
          if (x1 - x0 > 2 && h > 2) {
            const hole = new THREE.Path();
            hole.moveTo(x0, 0.5);
            hole.lineTo(x1, 0.5);
            hole.lineTo(x1, h);
            hole.lineTo(x0, h);
            hole.lineTo(x0, 0.5);
            wallShape.holes.push(hole);
          }
        }
      });
    }

    const wallGeom = new THREE.ExtrudeGeometry(wallShape, { depth: WALL_THICKNESS, bevelEnabled: false });
    wallGeom.translate(0, 0, -WALL_THICKNESS / 2);
    wallGeom.computeBoundingSphere();

    const wallMesh = new THREE.Mesh(wallGeom, initialWallMat);
    wallMesh.position.set(a[0], yOffset, a[1]);
    wallMesh.rotation.y = -angle;
    wallMesh.castShadow = opacity >= 1;
    wallMesh.receiveShadow = true;
    wallMesh.userData = {
      id: room.id,
      roomIds: new Set([room.id]),
      type: 'wall',
      floorIndex,
      baseOpacity: opacity,
      wallHeight: roomWallHeight,
      yOffset,
    };

    // Architectural top cap sharing palette materials
    if (opacity >= 1) {
      const capGeom = new THREE.BoxGeometry(length, 1.5, WALL_THICKNESS + 0.4);
      const capMesh = new THREE.Mesh(capGeom, wallMats.capOpaque);
      capMesh.position.set(length / 2, roomWallHeight + 0.75, 0);
      capMesh.userData = { type: 'wall-cap' };
      wallMesh.add(capMesh);
      wallMesh.userData.topCap = capMesh;
    }

    if (wallSegmentMap) {
      wallSegmentMap.set(_segmentKey(a, b, yOffset), wallMesh);
    }

    view.modelGroup.add(wallMesh);
    view.meshes.push(wallMesh);
  }

  const edges = new THREE.EdgesGeometry(floorGeom);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({
      color: themeColors.lines,
      linewidth: DIMENSIONS.LINE_WIDTH_3D,
      ...(opacity < 1 ? { transparent: true, opacity } : {}),
    })
  );
  line.position.y = yOffset + 0.05;
  view.modelGroup.add(line);
  view.meshes.push(line);
}
