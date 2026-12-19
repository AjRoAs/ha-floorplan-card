import * as THREE from 'three';
import { AESTHETIC_TYPES, DIMENSIONS } from '../../constants.js';
import { loadModel } from './loader.js';

const AESTHETIC_TYPE_MAP = new Map(AESTHETIC_TYPES.map((t) => [t.id, t]));

function _aestheticGeomKey(type) {
  if (type === 'table_round' || type === 'plant' || type === 'side_table' || type === 'rug_round') return 'cylinder';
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
  const isRug = aesthetic.type === 'rug' || aesthetic.type === 'rug_round';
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
  grp.userData = {
    type: 'aesthetic',
    id: aesthetic.id,
    ...(aesthetic.entity_id ? { entityId: aesthetic.entity_id } : {}),
  };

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
  } else if (aesthetic.type === 'tv_wall') {
    const y0 = DIMENSIONS.TV_WALL_MOUNT_HEIGHT;
    addBox(w, h3d, d, 0, y0 + h3d / 2, 0);
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1e3a8a, emissiveIntensity: 0.25, roughness: 0.15, metalness: 0.6, transparent: opacity < 1, opacity });
    addBox(w - 4, h3d - 4, 1, 0, y0 + h3d / 2, d / 2 + 0.5, screenMat, false);
  } else if (aesthetic.type === 'kitchen_sink') {
    addBox(w, h3d - 4, d, 0, (h3d - 4) / 2, 0);
    const topMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.15, transparent: opacity < 1, opacity });
    addBox(w + 2, 4, d + 2, 0, h3d - 2, 0, topMat);
    const basinMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.8, transparent: opacity < 1, opacity });
    addBox(w * 0.55, 2, d * 0.6, 0, h3d + 0.2, 0, basinMat, false);
    addBox(3, 26, 3, 0, h3d + 13, -d * 0.38, basinMat);
  } else if (aesthetic.type === 'oven') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x7c2d12, emissiveIntensity: 0.2, roughness: 0.2, metalness: 0.5, transparent: opacity < 1, opacity });
    addBox(w * 0.8, h3d * 0.22, 1, 0, h3d * 0.45, d / 2 + 0.5, glassMat, false);
    addBox(w * 0.8, h3d * 0.16, 1, 0, h3d * 0.72, d / 2 + 0.5, glassMat, false);
  } else if (aesthetic.type === 'upper_cabinet') {
    const y0 = DIMENSIONS.UPPER_CABINET_ELEVATION;
    addBox(w, h3d, d, 0, y0 + h3d / 2, 0);
    const lineMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, transparent: opacity < 1, opacity });
    addBox(1, h3d - 6, 1, 0, y0 + h3d / 2, d / 2 + 0.5, lineMat, false);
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
  } else if (aesthetic.type === 'fireplace') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const hearthMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9, transparent: opacity < 1, opacity });
    addBox(w * 0.62, h3d * 0.55, d * 0.4, 0, h3d * 0.32, d * 0.35, hearthMat, false);
    const fireMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 1.4, roughness: 0.5, transparent: opacity < 1, opacity });
    addBox(w * 0.42, h3d * 0.24, d * 0.22, 0, h3d * 0.18, d * 0.38, fireMat, false);
  } else if (aesthetic.type === 'piano') {
    addBox(w, h3d, d * 0.6, 0, h3d / 2, -d * 0.2);
    addBox(w, 12, d * 0.45, 0, 72, d * 0.24);
    const keysMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, transparent: opacity < 1, opacity });
    addBox(w - 10, 4, d * 0.34, 0, 79, d * 0.26, keysMat);
  } else if (aesthetic.type === 'bookshelf') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const shelfColors = [0xef4444, 0x3b82f6, 0xeab308, 0x22c55e];
    const stepH = h3d / 5;
    for (let i = 0; i < 4; i++) {
      const bm = new THREE.MeshStandardMaterial({ color: shelfColors[i], roughness: 0.7, transparent: opacity < 1, opacity });
      addBox(w * 0.75, Math.min(22, stepH * 0.6), 4, 0, stepH * (i + 0.8), d / 2 + 1, bm, false);
    }
  } else if (aesthetic.type === 'pool') {
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75, transparent: opacity < 1, opacity });
    addBox(w, 6, d, 0, 3, 0, deckMat, false);
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.15, metalness: 0.1, transparent: opacity < 1, opacity });
    addBox(Math.max(10, w - 24), 4, Math.max(10, d - 24), 0, 5, 0, waterMat, false);
  } else if (aesthetic.type === 'tree') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, transparent: opacity < 1, opacity });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(8, 12, h3d * 0.45, 10), trunkMat);
    trunk.position.set(0, h3d * 0.225, 0);
    trunk.castShadow = opacity >= 1;
    grp.add(trunk);
    const leafMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: opacity < 1, opacity });
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(Math.min(w, d) * 0.45, 1), leafMat);
    canopy.position.set(0, h3d * 0.68, 0);
    canopy.castShadow = opacity >= 1;
    grp.add(canopy);
  } else if (aesthetic.type === 'car') {
    addBox(w, h3d * 0.45, d, 0, h3d * 0.3, 0);
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.5, transparent: opacity < 1, opacity });
    addBox(w * 0.82, h3d * 0.38, d * 0.46, 0, h3d * 0.68, -d * 0.04, cabinMat);
    const wheelR = Math.min(20, Math.max(12, h3d * 0.14));
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, transparent: opacity < 1, opacity });
    [[-w * 0.48, -d * 0.3], [w * 0.48, -d * 0.3], [-w * 0.48, d * 0.3], [w * 0.48, d * 0.3]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 14, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, wheelR, wz);
      grp.add(wheel);
    });
  } else if (aesthetic.type === 'armchair') {
    addBox(w, h3d * 0.42, d, 0, h3d * 0.21, 0);
    addBox(w, h3d * 0.58, d * 0.24, 0, h3d * 0.71, -d * 0.38);
    addBox(w * 0.16, h3d * 0.36, d * 0.76, -w * 0.42, h3d * 0.52, d * 0.12);
    addBox(w * 0.16, h3d * 0.36, d * 0.76, w * 0.42, h3d * 0.52, d * 0.12);
  } else if (aesthetic.type === 'grill') {
    addBox(w * 0.7, h3d * 0.78, d * 0.85, 0, h3d * 0.39, 0);
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6, transparent: opacity < 1, opacity });
    addBox(w * 0.68, h3d * 0.24, d * 0.8, 0, h3d * 0.88, 0, hoodMat);
  } else if (aesthetic.type === 'kitchen_island') {
    addBox(w, h3d - 4, d, 0, (h3d - 4) / 2, 0);
    const topMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, transparent: opacity < 1, opacity });
    addBox(w + 6, 4, d + 6, 0, h3d - 2, 0, topMat);
  } else if (aesthetic.type === 'fridge_double') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.7, transparent: opacity < 1, opacity });
    addBox(3, h3d * 0.45, 4, -5, h3d * 0.56, d / 2 + 2, handleMat);
    addBox(3, h3d * 0.45, 4, 5, h3d * 0.56, d / 2 + 2, handleMat);
  } else if (aesthetic.type === 'dryer') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.3, metalness: 0.4, transparent: opacity < 1, opacity });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, h3d) * 0.28, Math.min(w, h3d) * 0.28, 3, 20), drumMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, h3d * 0.48, d / 2 + 1);
    grp.add(drum);
  } else if (aesthetic.type === 'recliner') {
    addBox(w, h3d * 0.4, d, 0, h3d * 0.2, 0);
    addBox(w, h3d * 0.62, d * 0.26, 0, h3d * 0.68, -d * 0.36);
    addBox(w * 0.16, h3d * 0.34, d * 0.7, -w * 0.42, h3d * 0.48, d * 0.05);
    addBox(w * 0.16, h3d * 0.34, d * 0.7, w * 0.42, h3d * 0.48, d * 0.05);
  } else if (aesthetic.type === 'bench') {
    addBox(w, 6, d, 0, h3d - 3, 0);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, transparent: opacity < 1, opacity });
    addBox(5, h3d - 6, d - 6, -w / 2 + 8, (h3d - 6) / 2, 0, legMat);
    addBox(5, h3d - 6, d - 6, w / 2 - 8, (h3d - 6) / 2, 0, legMat);
  } else if (aesthetic.type === 'cabinet_table') {
    const legH = Math.min(12, Math.max(4, h3d * 0.14));
    const topH = 4.5;
    const cabH = Math.max(10, h3d - legH - topH);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.35, transparent: opacity < 1, opacity });
    const doorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.86), roughness: 0.68, transparent: opacity < 1, opacity });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.75, transparent: opacity < 1, opacity });
    // 4 feet
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      addBox(4, legH, 4, sx * (w / 2 - 6), legH / 2, sz * (d / 2 - 5), legMat);
    });
    // Cabinet enclosure
    addBox(w - 4, cabH, d - 4, 0, legH + cabH / 2, 0);
    // Double front cabinet doors + handles
    const doorW = Math.max(8, (w - 10) / 2);
    const doorH = Math.max(6, cabH - 6);
    addBox(doorW, doorH, 2, -(doorW / 2 + 1), legH + cabH / 2, (d - 4) / 2 + 1, doorMat);
    addBox(doorW, doorH, 2, (doorW / 2 + 1), legH + cabH / 2, (d - 4) / 2 + 1, doorMat);
    addBox(2.2, Math.min(14, doorH * 0.35), 2.5, -4, legH + cabH / 2, (d - 4) / 2 + 2.5, handleMat);
    addBox(2.2, Math.min(14, doorH * 0.35), 2.5, 4, legH + cabH / 2, (d - 4) / 2 + 2.5, handleMat);
    // Overhanging tabletop slab
    addBox(w + 2, topH, d + 2, 0, legH + cabH + topH / 2, 0);
  } else if (aesthetic.type === 'coffee_table') {
    const legH = Math.max(8, h3d - 5);
    addBox(w, 5, d, 0, h3d - 2.5, 0);
    addBox(w * 0.84, 3, d * 0.78, 0, h3d * 0.32, 0);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, transparent: opacity < 1, opacity });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      addBox(4, legH, 4, sx * (w / 2 - 6), legH / 2, sz * (d / 2 - 6), legMat);
    });
  } else if (aesthetic.type === 'side_table') {
    const r = Math.min(w, d) / 2;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 4, 20), mat);
    top.position.y = h3d - 2;
    top.castShadow = opacity >= 1;
    top.receiveShadow = true;
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, transparent: opacity < 1, opacity });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, Math.max(6, h3d - 6), 12), stemMat);
    stem.position.y = (h3d - 4) / 2;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.65, 3, 16), stemMat);
    base.position.y = 1.5;
    grp.add(top, stem, base);
  } else if (aesthetic.type === 'nightstand') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.6, transparent: opacity < 1, opacity });
    addBox(w * 0.36, 2.5, 3, 0, h3d * 0.72, d / 2 + 1.5, handleMat);
    addBox(w * 0.36, 2.5, 3, 0, h3d * 0.36, d / 2 + 1.5, handleMat);
  } else if (aesthetic.type === 'crib') {
    const mattressMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.85, transparent: opacity < 1, opacity });
    addBox(w - 8, 12, d - 8, 0, h3d * 0.35, 0, mattressMat);
    // Corner posts
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      addBox(5, h3d, 5, sx * (w / 2 - 2.5), h3d / 2, sz * (d / 2 - 2.5));
    });
    // Top & bottom rails
    addBox(w, 4, 4, 0, h3d - 2, -d / 2 + 2);
    addBox(w, 4, 4, 0, h3d - 2, d / 2 - 2);
    addBox(4, 4, d, -w / 2 + 2, h3d - 2, 0);
    addBox(4, 4, d, w / 2 - 2, h3d - 2, 0);
    // Side slats
    const slats = Math.max(4, Math.floor(w / 14));
    for (let i = 1; i < slats; i++) {
      const sx = -w / 2 + (w * i) / slats;
      addBox(2, h3d * 0.62, 2, sx, h3d * 0.66, -d / 2 + 2);
      addBox(2, h3d * 0.62, 2, sx, h3d * 0.66, d / 2 - 2);
    }
  } else if (aesthetic.type === 'dishwasher') {
    addBox(w, h3d, d, 0, h3d / 2, 0);
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.4, transparent: opacity < 1, opacity });
    addBox(w - 4, 9, 2, 0, h3d - 8, d / 2 + 0.8, panelMat);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.7, transparent: opacity < 1, opacity });
    addBox(w * 0.55, 2.5, 3, 0, h3d - 16, d / 2 + 2, handleMat);
  } else if (aesthetic.type === 'microwave') {
    const elev = DIMENSIONS.MICROWAVE_ELEVATION ?? 90;
    addBox(w, h3d, d, 0, elev + h3d / 2, 0);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.5, transparent: opacity < 1, opacity });
    addBox(w * 0.62, h3d * 0.68, 1.5, -w * 0.1, elev + h3d / 2, d / 2 + 0.6, glassMat, false);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.4, roughness: 0.4, transparent: opacity < 1, opacity });
    addBox(w * 0.16, h3d * 0.25, 1.5, w * 0.34, elev + h3d * 0.62, d / 2 + 0.6, padMat, false);
  } else if (aesthetic.type === 'bidet') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.38, w * 0.32, h3d * 0.85, 16), mat);
    base.position.set(0, h3d * 0.425, d * 0.05);
    base.castShadow = opacity >= 1;
    const basinMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2, transparent: opacity < 1, opacity });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.28, w * 0.22, 4, 16), basinMat);
    basin.position.set(0, h3d * 0.86, d * 0.05);
    const faucetMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8, transparent: opacity < 1, opacity });
    addBox(3, 10, 4, 0, h3d * 0.92, -d * 0.32, faucetMat);
    grp.add(base, basin);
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
  const needsMaterialClone = Boolean(customColor || opacity < 1 || aesthetic.entity_id);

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

  const isRug = aesthetic.type === 'rug' || aesthetic.type === 'rug_round';
  const targetH = isRug ? 2 : Math.max(h3d, 2);
  const sx = size.x > 0.01 ? w / size.x : 1;
  const sy = size.y > 0.01 ? targetH / size.y : 1;
  const sz = size.z > 0.01 ? d / size.z : 1;

  model.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);
  model.scale.set(sx, sy, sz);

  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = !isRug && opacity >= 1;
    child.receiveShadow = true;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if (!m) return;
      if (customColor && m.color) {
        // Tint primary body/seat/mattress/top meshes while preserving pillows/faucets/handles/legs/pots
        const n = (child.name || '').toLowerCase();
        const isSecondaryPart = ['pillow-left', 'pillow-right', 'faucet', 'handle-left', 'handle-right', 'basin', 'pot', 'pedestal', 'headboard'].includes(n)
          || n.startsWith('leg')
          || n.includes('handle');
        if (!isSecondaryPart) {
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
  grp.userData = {
    type: 'aesthetic',
    id: aesthetic.id,
    ...(aesthetic.entity_id ? { entityId: aesthetic.entity_id } : {}),
  };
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
    const h3d = typeof aesthetic.h3d === 'number' && aesthetic.h3d > 0 ? aesthetic.h3d : (typeInfo?.h3d ?? 80);
    const rot = ((aesthetic.rot || 0) * Math.PI) / 180;
    const absX = room.minX + (aesthetic.x || 0) + w / 2;
    const absZ = room.minZ + (aesthetic.z || 0) + d / 2;

    if (aesthetic.type === 'presence_zone') {
      // Flat glow on the floor; LightingManager.updatePresenceZones toggles it from the sensor state
      const mat = new THREE.MeshBasicMaterial({
        color: _parseSafeColor(aesthetic.color, typeInfo?.color), transparent: true, opacity: 0.06, depthWrite: false,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      plane.rotation.x = -Math.PI / 2;
      const grp = new THREE.Group();
      grp.position.set(absX, yOffset + 1, absZ);
      grp.rotation.y = -rot;
      grp.userData = { type: 'aesthetic', id: aesthetic.id, presenceZone: true, entityId: aesthetic.entity_id };
      grp.add(plane);
      view.modelGroup.add(grp);
      view.meshes.push(grp);
      return;
    }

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
        // Rise towards local -z: matches the 2D/editor UP arrow
        stepMesh.position.set(0, stepH * (i + 0.5), d / 2 - stepD * (i + 0.5));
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
