import * as THREE from 'three';
import { AESTHETIC_TYPES } from '../../constants.js';

const AESTHETIC_TYPE_MAP = new Map(AESTHETIC_TYPES.map(t => [t.id, t]));

function _aestheticGeomKey(type) {
  if (type === 'table_round' || type === 'plant') return 'cylinder';
  if (type === 'rug') return 'rug';
  return 'box';
}

export function buildAesthetics(view, floorConfig = null, yOffset = 0) {
  const aesthetics = (floorConfig || view.config).aesthetics;
  if (!aesthetics?.length) return;

  const rooms = (floorConfig || view.config).rooms || [];
  const floorH = (floorConfig || view.config)?.height ?? 300;
  const roomMap = new Map(rooms.map(r => {
    const xs = r.points.map(p => p[0]);
    const zs = r.points.map(p => p[1]);
    return [r.id, { minX: Math.min(...xs), minZ: Math.min(...zs) }];
  }));

  // Group by geomKey+colorHex for InstancedMesh batching.
  // Stairs are handled individually (multi-mesh per item).
  const instanceGroups = new Map();

  aesthetics.forEach(aesthetic => {
    const room = roomMap.get(aesthetic.room);
    if (!room) return;

    const typeInfo = AESTHETIC_TYPE_MAP.get(aesthetic.type) || AESTHETIC_TYPE_MAP.get('custom');
    const w = aesthetic.w || 100;
    const d = aesthetic.d || 100;
    const h3d = typeInfo?.h3d ?? 80;
    const rot = ((aesthetic.rot || 0) * Math.PI) / 180;
    const absX = room.minX + (aesthetic.x || 0) + w / 2;
    const absZ = room.minZ + (aesthetic.z || 0) + d / 2;
    const colorHex = parseInt((aesthetic.color || typeInfo?.color || '#607d8b').replace('#', ''), 16);

    if (aesthetic.type === 'stairs') {
      const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7, metalness: 0.05 });
      const numSteps = Math.max(4, Math.round(d / 20));
      const stepD = d / numSteps;
      const stepH = floorH / numSteps;
      const grp = new THREE.Group();
      grp.position.set(absX, yOffset, absZ);
      grp.rotation.y = -rot;
      grp.userData = { type: 'aesthetic', id: aesthetic.id };
      for (let i = 0; i < numSteps; i++) {
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(w, stepH, stepD), mat);
        stepMesh.position.set(0, stepH * (i + 0.5), -d / 2 + stepD * (i + 0.5));
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        grp.add(stepMesh);
      }
      view.modelGroup.add(grp);
      return;
    }

    const geomKey = _aestheticGeomKey(aesthetic.type);
    const groupKey = `${geomKey}|${colorHex}`;
    if (!instanceGroups.has(groupKey)) {
      instanceGroups.set(groupKey, { geomKey, colorHex, isRug: aesthetic.type === 'rug', items: [] });
    }
    instanceGroups.get(groupKey).items.push({ aesthetic, absX, absZ, w, d, h3d, rot });
  });

  const dummy = new THREE.Object3D();

  for (const { geomKey, colorHex, isRug, items } of instanceGroups.values()) {
    const count = items.length;
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7, metalness: 0.05 });

    let baseGeom;
    if (geomKey === 'cylinder') baseGeom = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
    else baseGeom = new THREE.BoxGeometry(1, 1, 1);

    const mesh = new THREE.InstancedMesh(baseGeom, mat, count);
    mesh.castShadow = !isRug;
    mesh.receiveShadow = true;
    mesh.userData = { type: 'aesthetic-batch', geomKey };

    items.forEach(({ aesthetic, absX, absZ, w, d, h3d, rot }, i) => {
      dummy.position.set(absX, yOffset + (isRug ? 1 : Math.max(h3d, 1) / 2), absZ);
      dummy.rotation.set(0, -rot, 0);
      if (geomKey === 'cylinder') {
        const radius = Math.min(w, d);
        dummy.scale.set(radius, Math.max(h3d, 1), radius);
      } else if (isRug) {
        dummy.scale.set(w, 2, d);
      } else {
        dummy.scale.set(w, Math.max(h3d, 1), d);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    view.modelGroup.add(mesh);
  }
}
