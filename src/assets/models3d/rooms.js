import * as THREE from 'three';
import { DIMENSIONS } from '../../constants.js';
import { getProjectedDist } from '../../utils/helpers.js';
import { resolveWindowConfig } from '../../utils/configResolver.js';

export function buildCeilingSlab(view, rooms, yPos, opacity) {
  rooms.forEach(room => {
    if (!room.points?.length) return;
    const shape = new THREE.Shape();
    room.points.forEach((p, i) => i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1]));
    const geom = new THREE.ExtrudeGeometry(shape, { depth: DIMENSIONS.FLOOR_THICKNESS, bevelEnabled: false });
    geom.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x888888, roughness: 0.9, metalness: 0.0,
      transparent: true, opacity, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = yPos;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { type: 'ceiling', id: room.id };
    view.modelGroup.add(mesh);
    view.meshes.push(mesh);
  });
}

export function buildRoom(view, room, WALL_HEIGHT, WALL_THICKNESS, FLOOR_THICKNESS, yOffset = 0, floorConfig = null, opacity = 1.0, sharedWallMat = null) {
  const cfg = floorConfig || view.config;
  const shape = new THREE.Shape();
  room.points.forEach((p, i) => i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1]));

  const floorGeom = new THREE.ExtrudeGeometry(shape, { depth: FLOOR_THICKNESS, bevelEnabled: false });
  floorGeom.rotateX(Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: room.color, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide,
    ...(opacity < 1 ? { transparent: true, opacity } : {})
  });
  const floorMesh = new THREE.Mesh(floorGeom, floorMat);
  floorMesh.position.y = yOffset;
  floorMesh.receiveShadow = true;
  floorMesh.userData = { id: room.id, type: 'floor' };
  view.modelGroup.add(floorMesh);
  view.meshes.push(floorMesh);

  for (let i = 0; i < room.points.length; i++) {
    if (!room.walls.includes(i)) continue;

    const wallMat = sharedWallMat || new THREE.MeshStandardMaterial({
      color: view.getThemeColors().wall, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide,
      ...(opacity < 1 ? { transparent: true, opacity } : {})
    });
    const a = room.points[i];
    const b = room.points[(i + 1) % room.points.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const angle = Math.atan2(dz, dx);

    const wallShape = new THREE.Shape();
    wallShape.moveTo(0, 0);
    wallShape.lineTo(length, 0);
    wallShape.lineTo(length, WALL_HEIGHT);
    wallShape.lineTo(0, WALL_HEIGHT);
    wallShape.lineTo(0, 0);

    if (cfg.windows) {
      cfg.windows.forEach(win => {
        const d = getProjectedDist(win.x, win.z, a[0], a[1], b[0], b[1]);
        if (d !== null) {
          const resolvedWin = resolveWindowConfig(win, length, WALL_HEIGHT);
          const w = resolvedWin.w;
          const h = resolvedWin.h;
          const y = resolvedWin.y;
          const finalH = (y + h > WALL_HEIGHT) ? (WALL_HEIGHT - y) : h;
          const hole = new THREE.Path();
          hole.moveTo(d - w / 2, y);
          hole.lineTo(d + w / 2, y);
          hole.lineTo(d + w / 2, y + finalH);
          hole.lineTo(d - w / 2, y + finalH);
          hole.lineTo(d - w / 2, y);
          wallShape.holes.push(hole);
        }
      });
    }
    if (cfg.doors) {
      cfg.doors.forEach(door => {
        const d = getProjectedDist(door.x, door.z, a[0], a[1], b[0], b[1]);
        if (d !== null) {
          const w = door.w || DIMENSIONS.DOOR_WIDTH;
          const h = door.h || DIMENSIONS.DOOR_HEIGHT;
          const hole = new THREE.Path();
          hole.moveTo(d - w / 2, 0);
          hole.lineTo(d + w / 2, 0);
          hole.lineTo(d + w / 2, h);
          hole.lineTo(d - w / 2, h);
          hole.lineTo(d - w / 2, 0);
          wallShape.holes.push(hole);
        }
      });
    }

    const wallGeom = new THREE.ExtrudeGeometry(wallShape, { depth: WALL_THICKNESS, bevelEnabled: false });
    wallGeom.translate(0, 0, -WALL_THICKNESS / 2);
    const wallMesh = new THREE.Mesh(wallGeom, wallMat);
    wallMesh.position.set(a[0], yOffset, a[1]);
    wallMesh.rotation.y = -angle;
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    wallMesh.userData = { id: room.id, type: 'wall' };
    view.modelGroup.add(wallMesh);
    view.meshes.push(wallMesh);
  }

  const edges = new THREE.EdgesGeometry(floorGeom);
  const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
    color: view.getThemeColors().lines,
    linewidth: DIMENSIONS.LINE_WIDTH_3D,
    ...(opacity < 1 ? { transparent: true, opacity } : {})
  }));
  line.position.y = yOffset + 0.02;
  view.modelGroup.add(line);
  view.meshes.push(line);
}
