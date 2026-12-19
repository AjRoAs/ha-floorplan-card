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

let _cachedWallTextures = null;
const _cachedFloorMaterials = new Map();

function _getWallPlasterTextures() {
  if (_cachedWallTextures) return _cachedWallTextures;
  if (typeof document === 'undefined') return null;
  const cvs = document.createElement('canvas');
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  // Fine matte architectural plaster diffuse texture (high-value neutral so material.color tints cleanly)
  ctx.fillStyle = '#f2f3f5';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal trowel strokes + fine mineral speckle
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 14 + rand() * 38;
    const h = 2 + rand() * 5;
    const v = Math.round(234 + rand() * 18);
    ctx.fillStyle = `rgba(${v},${v},${v + 1},0.22)`;
    ctx.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = Math.round(218 + rand() * 34);
    ctx.fillStyle = `rgba(${v},${v},${v},0.26)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const map = new THREE.CanvasTexture(cvs);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  // ExtrudeGeometry emits UVs in cm; 1/140 tiles cleanly at 140 cm per repeat
  map.repeat.set(1 / 140, 1 / 140);
  map.colorSpace = THREE.SRGBColorSpace;
  map.userData = { shared: true };

  // Reuse canvas data as a subtle bump map for tactile plaster catch-light
  const bump = new THREE.CanvasTexture(cvs);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(1 / 140, 1 / 140);
  bump.userData = { shared: true };

  _cachedWallTextures = { map, bump };
  return _cachedWallTextures;
}

function _getFloorMaterialPreset(materialId = 'default') {
  const id = materialId || 'default';
  if (_cachedFloorMaterials.has(id)) return _cachedFloorMaterials.get(id);
  if (typeof document === 'undefined') return { map: null, bump: null, roughness: 0.8, metalness: 0.04, bumpScale: 0 };

  const cvs = document.createElement('canvas');
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext('2d');
  if (!ctx) return { map: null, bump: null, roughness: 0.8, metalness: 0.04, bumpScale: 0 };

  let seed = 4242 + id.length * 131;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let roughness = 0.8;
  let metalness = 0.04;
  let bumpScale = 1.0;
  let tileCm = 110;

  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, 256, 256);

  if (id === 'wood') {
    roughness = 0.62;
    metalness = 0.04;
    bumpScale = 1.4;
    tileCm = 120;
    const plankH = 32;
    for (let row = 0; row < 8; row++) {
      const y = row * plankH;
      const shade = 232 + Math.round((rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
      ctx.fillRect(0, y, 256, plankH);
      // Wood grain streaks
      for (let g = 0; g < 18; g++) {
        const gy = y + rand() * plankH;
        ctx.fillStyle = `rgba(120,100,80,${(0.05 + rand() * 0.09).toFixed(2)})`;
        ctx.fillRect(0, gy, 256, 1 + rand() * 1.5);
      }
      // Plank seams (staggered)
      ctx.strokeStyle = 'rgba(70,55,40,0.38)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(256, y + 0.5);
      const jointX = ((row * 96 + 48) % 256);
      ctx.moveTo(jointX + 0.5, y);
      ctx.lineTo(jointX + 0.5, y + plankH);
      ctx.stroke();
    }
  } else if (id === 'carpet') {
    roughness = 0.96;
    metalness = 0.0;
    bumpScale = 2.0;
    tileCm = 70;
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const v = 216 + Math.round(rand() * 34);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 3, 3);
      }
    }
    ctx.strokeStyle = 'rgba(100,100,100,0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 256; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i, 256);
      ctx.moveTo(0, i); ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else if (id === 'stone') {
    roughness = 0.88;
    metalness = 0.03;
    bumpScale = 2.4;
    tileCm = 130;
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, 256, 256);
    const rows = [0, 64, 128, 192];
    rows.forEach((y, ri) => {
      const offset = (ri % 2) * 42;
      for (let x = -42; x < 256; x += 84) {
        const v = 218 + Math.round(rand() * 30);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x + offset + 3, y + 3, 78, 58);
      }
    });
    for (let i = 0; i < 1400; i++) {
      const v = 180 + Math.round(rand() * 65);
      ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
      ctx.fillRect(rand() * 256, rand() * 256, 2.5, 2.5);
    }
  } else if (id === 'ceramic') {
    roughness = 0.36;
    metalness = 0.08;
    bumpScale = 1.1;
    tileCm = 90;
    ctx.fillStyle = '#f5f6f8';
    ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = 240 + Math.round((rand() - 0.5) * 10);
        ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
        ctx.fillRect(c * 64 + 2, r * 64 + 2, 60, 60);
      }
    }
    ctx.strokeStyle = 'rgba(110,120,135,0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i, 256);
      ctx.moveTo(0, i); ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else if (id === 'grass') {
    roughness = 0.94;
    metalness = 0.0;
    bumpScale = 2.2;
    tileCm = 95;
    ctx.fillStyle = '#e4ece4';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const v = 175 + Math.round(rand() * 75);
      ctx.fillStyle = `rgba(${v - 15},${v},${v - 18},0.48)`;
      ctx.fillRect(x, y, 2, 5 + rand() * 4);
    }
  } else if (id === 'dirt') {
    roughness = 0.96;
    metalness = 0.0;
    bumpScale = 2.5;
    tileCm = 100;
    ctx.fillStyle = '#dfd8d0';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      const v = 150 + Math.round(rand() * 95);
      ctx.fillStyle = `rgba(${v},${v - 6},${v - 14},0.45)`;
      const sz = 1.5 + rand() * 3.5;
      ctx.fillRect(rand() * 256, rand() * 256, sz, sz);
    }
  } else if (id === 'concrete') {
    roughness = 0.86;
    metalness = 0.03;
    bumpScale = 1.3;
    tileCm = 140;
    ctx.fillStyle = '#e8eaed';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const v = 195 + Math.round(rand() * 52);
      ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
      ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
    }
  } else if (id === 'marble') {
    roughness = 0.25;
    metalness = 0.06;
    bumpScale = 0.4;
    tileCm = 150;
    ctx.fillStyle = '#f6f6f5';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(130,138,150,0.28)';
    for (let v = 0; v < 9; v++) {
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      let vx = rand() * 256;
      let vy = 0;
      ctx.moveTo(vx, vy);
      while (vy < 256) {
        vx += (rand() - 0.35) * 24;
        vy += 18 + rand() * 14;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }
  } else {
    // Default subtle architectural floor micro-tile
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i + 0.5, 0); ctx.lineTo(i + 0.5, 256);
      ctx.moveTo(0, i + 0.5); ctx.lineTo(256, i + 0.5);
      ctx.stroke();
    }
    for (let i = 0; i < 900; i++) {
      const v = Math.round(226 + rand() * 26);
      ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(cvs);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / tileCm, 1 / tileCm);
  map.colorSpace = THREE.SRGBColorSpace;
  map.userData = { shared: true };

  const bump = new THREE.CanvasTexture(cvs);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(1 / tileCm, 1 / tileCm);
  bump.userData = { shared: true };

  const preset = { map, bump, roughness, metalness, bumpScale };
  _cachedFloorMaterials.set(id, preset);
  return preset;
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
  const plaster = _getWallPlasterTextures();

  view._wallMaterials = {
    opaque: new THREE.MeshStandardMaterial({
      color: wallColor,
      map: plaster?.map || null,
      bumpMap: plaster?.bump || null,
      bumpScale: 1.35,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.FrontSide,
    }),
    frontCutaway: new THREE.MeshStandardMaterial({
      color: wallColor,
      map: plaster?.map || null,
      roughness: 0.36,
      metalness: 0.08,
      side: THREE.FrontSide,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
    }),
    fade: new THREE.MeshStandardMaterial({
      color: wallColor,
      map: plaster?.map || null,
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
      roughness: 0.78,
      metalness: 0.05,
      side: THREE.FrontSide,
    }),
    capFront: new THREE.MeshStandardMaterial({
      color: topCapColor,
      roughness: 0.5,
      metalness: 0.08,
      side: THREE.FrontSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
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
  const floorPreset = _getFloorMaterialPreset(room.floor_material);
  const floorMat = new THREE.MeshStandardMaterial({
    color: room.color,
    map: floorPreset.map || null,
    bumpMap: floorPreset.bump || null,
    bumpScale: floorPreset.bumpScale,
    roughness: floorPreset.roughness,
    metalness: floorPreset.metalness,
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
