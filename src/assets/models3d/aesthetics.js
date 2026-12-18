import * as THREE from 'three';
import { AESTHETIC_TYPES } from '../../constants.js';
import { loadModel } from './loader.js';

const AESTHETIC_TYPE_MAP = new Map(AESTHETIC_TYPES.map((t) => [t.id, t]));

function _aestheticGeomKey(type) {
  if (type === 'table_round' || type === 'plant') return 'cylinder';
  if (type === 'rug') return 'rug';
  return 'box';
}

function _parseSafeColor(colorStr, fallback = '#607d8b') {
  try {
    return new THREE.Color(colorStr || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

function _buildProceduralFallback(view, aesthetic, absX, yOffset, absZ, w, h3d, d, rot, color, opacity) {
  const isRug = aesthetic.type === 'rug';
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.08,
    transparent: opacity < 1,
    opacity,
  });

  const grp = new THREE.Group();
  grp.position.set(absX, yOffset, absZ);
  grp.rotation.y = -rot;
  grp.userData = { type: 'aesthetic', id: aesthetic.id };

  const addBox = (bw, bh, bd, px, py, pz, material = mat, cast = opacity >= 1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), material);
    m.position.set(px, py, pz);
    m.castShadow = cast;
    m.receiveShadow = true;
    grp.add(m);
    return m;
  };

  if (aesthetic.type === 'desk') {
    const topH = 4;
    const legH = Math.max(10, h3d - topH);
    addBox(w, topH, d, 0, legH + topH / 2, 0);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.3, transparent: opacity < 1, opacity });
    addBox(4, legH, d - 6, -w / 2 + 4, legH / 2, 0, legMat);
    addBox(4, legH, d - 6, w / 2 - 4, legH / 2, 0, legMat);
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.5, transparent: opacity < 1, opacity });
    addBox(w * 0.45, 28, 3, 0, h3d + 18, -d * 0.25, screenMat);
    addBox(8, 8, 6, 0, h3d + 4, -d * 0.25, legMat);
  } else if (aesthetic.type === 'tv') {
    const cabH = h3d * 0.85;
    addBox(w, cabH, d, 0, cabH / 2, 0);
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.6, transparent: opacity < 1, opacity });
    addBox(w * 0.82, 58, 4, 0, cabH + 34, -d * 0.15, screenMat);
    addBox(w * 0.25, 6, 12, 0, cabH + 3, -d * 0.15, screenMat);
  } else if (aesthetic.type === 'stove') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const burnerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4, transparent: opacity < 1, opacity });
    const offsets = [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]];
    offsets.forEach(([ox, oz]) => {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) * 0.14, Math.min(w, d) * 0.15, 2, 16), burnerMat);
      cyl.position.set(ox * w, h3d + 1, oz * d);
      grp.add(cyl);
    });
  } else if (aesthetic.type === 'fridge') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.7, transparent: opacity < 1, opacity });
    addBox(3, h3d * 0.35, 4, -w * 0.36, h3d * 0.72, d / 2 + 2, handleMat);
    addBox(3, h3d * 0.35, 4, -w * 0.36, h3d * 0.3, d / 2 + 2, handleMat);
  } else if (aesthetic.type === 'washer') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.6, transparent: opacity < 1, opacity });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, h3d) * 0.28, Math.min(w, h3d) * 0.28, 3, 20), drumMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, h3d * 0.48, d / 2 + 1);
    grp.add(drum);
  } else if (aesthetic.type === 'kitchen_counter') {
    addBox(w, h3d - 4, d, 0, (h3d - 4) / 2, 0);
    const topMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.15, transparent: opacity < 1, opacity });
    addBox(w + 2, 4, d + 2, 0, h3d - 2, 0, topMat);
    addBox(w, 12, 3, 0, h3d + 6, -d / 2 + 1.5, topMat);
  } else if (aesthetic.type === 'shower') {
    addBox(w, 8, d, 0, 4, 0);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: Math.min(opacity, 0.28),
    });
    addBox(w, h3d - 8, 2, 0, 8 + (h3d - 8) / 2, d / 2 - 1, glassMat, false);
    addBox(2, h3d - 8, d, w / 2 - 1, 8 + (h3d - 8) / 2, 0, glassMat, false);
  } else {
    const geomKey = _aestheticGeomKey(aesthetic.type);
    const geom = geomKey === 'cylinder'
      ? new THREE.CylinderGeometry(Math.min(w, d) / 2, Math.min(w, d) / 2, Math.max(h3d, 1), 16)
      : new THREE.BoxGeometry(w, isRug ? 2 : Math.max(h3d, 1), d);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(0, isRug ? 1 : Math.max(h3d, 1) / 2, 0);
    mesh.castShadow = !isRug && opacity >= 1;
    mesh.receiveShadow = true;
    grp.add(mesh);
  }

  view.modelGroup.add(grp);
  view.meshes.push(grp);
}

async function _buildFurnitureAsync(view, aesthetic, typeInfo, absX, yOffset, absZ, w, h3d, d, rot, opacity) {
  const gen = view._sceneGeneration;
  const modelName = `furniture-${(aesthetic.type || 'custom').replace(/_/g, '-')}`;
  const customColor = aesthetic.color ? _parseSafeColor(aesthetic.color, typeInfo?.color) : null;
  const defaultColor = _parseSafeColor(typeInfo?.color || '#607d8b');
  const needsMaterialClone = Boolean(customColor || opacity < 1);

  const model = await loadModel(modelName, { cloneMaterials: needsMaterialClone });
  if (view._sceneGeneration !== gen || !view.modelGroup) return;

  if (!model) {
    _buildProceduralFallback(view, aesthetic, absX, yOffset, absZ, w, h3d, d, rot, customColor || defaultColor, opacity);
    view.markShadowsDirty?.();
    view.requestRender?.();
    return;
  }

  // Fit GLTF bounding box to requested (w, h3d, d) while resting at y = 0
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const targetH = aesthetic.type === 'rug' ? 2 : Math.max(h3d, 2);
  const sx = size.x > 0.01 ? w / size.x : 1;
  const sy = size.y > 0.01 ? targetH / size.y : 1;
  const sz = size.z > 0.01 ? d / size.z : 1;

  model.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);
  model.scale.set(sx, sy, sz);

  const isRug = aesthetic.type === 'rug';
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = !isRug && opacity >= 1;
    child.receiveShadow = true;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if (!m) return;
      if (customColor && m.color) {
        // Tint primary body/seat/mattress/top meshes while preserving pillows/faucets/handles
        if (!['pillow-left', 'pillow-right', 'faucet', 'handle-left', 'handle-right', 'basin'].includes(child.name)) {
          m.color.copy(customColor);
        }
      }
      if (opacity < 1) {
        m.transparent = true;
        m.opacity = opacity;
      }
    });
  });

  const grp = new THREE.Group();
  grp.position.set(absX, yOffset, absZ);
  grp.rotation.y = -rot;
  grp.userData = { type: 'aesthetic', id: aesthetic.id };
  grp.add(model);

  view.modelGroup.add(grp);
  view.meshes.push(grp);
  view.markShadowsDirty?.();
  view.requestRender?.();
}

export function buildAesthetics(view, floorConfig = null, yOffset = 0, opacity = 1.0) {
  const cfg = floorConfig || view.config;
  const aesthetics = cfg.aesthetics;
  if (!aesthetics?.length) return;

  const rooms = cfg.rooms || [];
  const floorH = cfg.height ?? 300;
  const roomMap = new Map();
  for (const r of rooms) {
    if (!r.points?.length) continue;
    let minX = Infinity, minZ = Infinity;
    for (const p of r.points) {
      if (p[0] < minX) minX = p[0];
      if (p[1] < minZ) minZ = p[1];
    }
    roomMap.set(r.id, { minX, minZ });
  }

  aesthetics.forEach((aesthetic) => {
    const room = roomMap.get(aesthetic.room);
    if (!room) return;

    const typeInfo = AESTHETIC_TYPE_MAP.get(aesthetic.type) || AESTHETIC_TYPE_MAP.get('custom');
    const w = aesthetic.w || 100;
    const d = aesthetic.d || 100;
    const h3d = typeInfo?.h3d ?? 80;
    const rot = ((aesthetic.rot || 0) * Math.PI) / 180;
    const absX = room.minX + (aesthetic.x || 0) + w / 2;
    const absZ = room.minZ + (aesthetic.z || 0) + d / 2;

    if (aesthetic.type === 'stairs') {
      const color = _parseSafeColor(aesthetic.color, typeInfo?.color || '#999999');
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.7,
        metalness: 0.05,
        transparent: opacity < 1,
        opacity,
      });
      const numSteps = Math.max(4, Math.round(d / 20));
      const stepD = d / numSteps;
      const stepH = floorH / numSteps;
      const grp = new THREE.Group();
      grp.position.set(absX, yOffset, absZ);
      grp.rotation.y = -rot;
      grp.userData = { type: 'aesthetic', id: aesthetic.id };
      const stepGeom = new THREE.BoxGeometry(w, stepH, stepD);
      for (let i = 0; i < numSteps; i++) {
        const stepMesh = new THREE.Mesh(stepGeom, mat);
        stepMesh.position.set(0, stepH * (i + 0.5), -d / 2 + stepD * (i + 0.5));
        stepMesh.castShadow = opacity >= 1;
        stepMesh.receiveShadow = true;
        grp.add(stepMesh);
      }
      view.modelGroup.add(grp);
      view.meshes.push(grp);
      return;
    }

    _buildFurnitureAsync(view, aesthetic, typeInfo, absX, yOffset, absZ, w, h3d, d, rot, opacity);
  });
}
