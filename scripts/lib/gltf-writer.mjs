/**
 * Minimal GLTF 2.0 writer — no browser APIs required.
 * Converts Three.js scenes/groups to .gltf JSON (base64-embedded buffer).
 *
 * Supported geometry: BufferGeometry with position + optional normal + optional index.
 * Supported materials: color-only (converted to PBR baseColorFactor).
 */

import * as THREE from 'three';

const FLOAT = 5126;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;
const ARRAY_BUFFER = 34962;   // VBO
const ELEMENT_ARRAY = 34963;  // IBO

export function sceneToGltf(root) {
  const accessors = [];
  const meshDefs = [];
  const nodeDefs = [];
  const matDefs = [];

  const bufferChunks = [];
  let byteOffset = 0;

  function appendChunk(typedArray, target) {
    // Align to 4 bytes
    const pad = (4 - (byteOffset % 4)) % 4;
    if (pad > 0) bufferChunks.push(Buffer.alloc(pad));

    const buf = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    bufferChunks.push(buf);
    const view = { buffer: 0, byteOffset: byteOffset + pad, byteLength: buf.byteLength, target };
    byteOffset += pad + buf.byteLength;
    return view;
  }

  function processNode(obj) {
    if (obj instanceof THREE.Mesh) {
      const geom = obj.geometry;
      const mat = obj.material;

      // ── Material ──────────────────────────────────────────────────────────
      const color = mat.color ? [mat.color.r, mat.color.g, mat.color.b, mat.opacity ?? 1] : [0.5, 0.5, 0.5, 1];
      const emissive = mat.emissive && (mat.emissive.r > 0 || mat.emissive.g > 0 || mat.emissive.b > 0)
        ? [mat.emissive.r, mat.emissive.g, mat.emissive.b]
        : null;
      const matIdx = matDefs.length;
      matDefs.push({
        name: mat.name || `mat_${matIdx}`,
        pbrMetallicRoughness: {
          baseColorFactor: color,
          metallicFactor: mat.metalness ?? 0,
          roughnessFactor: mat.roughness ?? 0.5,
        },
        ...(emissive ? { emissiveFactor: emissive } : {}),
        ...(mat.transparent && mat.opacity < 1 ? { alphaMode: 'BLEND' } : {}),
        doubleSided: mat.side === THREE.DoubleSide,
      });

      // ── Geometry ──────────────────────────────────────────────────────────
      const posAttr = geom.attributes.position;
      const normAttr = geom.attributes.normal;
      const idxAttr = geom.index;

      if (!posAttr) return undefined; // skip degenerate geometry

      const primitiveAttrs = {};

      // POSITION
      const posArray = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        posArray[i * 3]     = posAttr.getX(i);
        posArray[i * 3 + 1] = posAttr.getY(i);
        posArray[i * 3 + 2] = posAttr.getZ(i);
      }
      const posMin = [Infinity, Infinity, Infinity];
      const posMax = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < posAttr.count; i++) {
        posMin[0] = Math.min(posMin[0], posArray[i * 3]);
        posMin[1] = Math.min(posMin[1], posArray[i * 3 + 1]);
        posMin[2] = Math.min(posMin[2], posArray[i * 3 + 2]);
        posMax[0] = Math.max(posMax[0], posArray[i * 3]);
        posMax[1] = Math.max(posMax[1], posArray[i * 3 + 1]);
        posMax[2] = Math.max(posMax[2], posArray[i * 3 + 2]);
      }
      const posView = appendChunk(posArray, ARRAY_BUFFER);
      const posAccIdx = accessors.length;
      accessors.push({ bufferView: posView, componentType: FLOAT, count: posAttr.count, type: 'VEC3', min: posMin, max: posMax, _view: posView });
      primitiveAttrs.POSITION = posAccIdx;

      // NORMAL
      if (normAttr) {
        const normArray = new Float32Array(normAttr.count * 3);
        for (let i = 0; i < normAttr.count; i++) {
          normArray[i * 3]     = normAttr.getX(i);
          normArray[i * 3 + 1] = normAttr.getY(i);
          normArray[i * 3 + 2] = normAttr.getZ(i);
        }
        const normView = appendChunk(normArray, ARRAY_BUFFER);
        const normAccIdx = accessors.length;
        accessors.push({ bufferView: normView, componentType: FLOAT, count: normAttr.count, type: 'VEC3', _view: normView });
        primitiveAttrs.NORMAL = normAccIdx;
      }

      const primitiveIdx = meshDefs.length;

      // INDEX
      let indexAccIdx = undefined;
      if (idxAttr) {
        const count = idxAttr.count;
        const useInt = count > 65535;
        const idxArray = useInt ? new Uint32Array(count) : new Uint16Array(count);
        for (let i = 0; i < count; i++) idxArray[i] = idxAttr.getX(i);
        const idxView = appendChunk(idxArray, ELEMENT_ARRAY);
        indexAccIdx = accessors.length;
        accessors.push({ bufferView: idxView, componentType: useInt ? UNSIGNED_INT : UNSIGNED_SHORT, count, type: 'SCALAR', _view: idxView });
      }

      meshDefs.push({
        name: obj.name || `mesh_${primitiveIdx}`,
        primitives: [{ attributes: primitiveAttrs, ...(indexAccIdx !== undefined ? { indices: indexAccIdx } : {}), material: matIdx }]
      });

      // Node with transform
      const pos = obj.position;
      const rot = obj.quaternion;
      const scl = obj.scale;
      const nodeIdx = nodeDefs.length;
      const nodeDef = {
        name: obj.name || `node_${nodeIdx}`,
        mesh: primitiveIdx,
      };
      if (pos.x !== 0 || pos.y !== 0 || pos.z !== 0) nodeDef.translation = [pos.x, pos.y, pos.z];
      if (rot.x !== 0 || rot.y !== 0 || rot.z !== 0 || rot.w !== 1) nodeDef.rotation = [rot.x, rot.y, rot.z, rot.w];
      if (scl.x !== 1 || scl.y !== 1 || scl.z !== 1) nodeDef.scale = [scl.x, scl.y, scl.z];
      nodeDefs.push(nodeDef);
      return nodeIdx;

    } else if (obj instanceof THREE.Group || obj instanceof THREE.Scene) {
      const children = [];
      obj.children.forEach(child => {
        const idx = processNode(child);
        if (idx !== undefined) children.push(idx);
      });
      if (children.length === 0) return undefined;

      const pos = obj.position;
      const rot = obj.quaternion;
      const scl = obj.scale;
      const nodeIdx = nodeDefs.length;
      const nodeDef = {
        name: obj.name || `group_${nodeIdx}`,
        children,
      };
      if (pos.x !== 0 || pos.y !== 0 || pos.z !== 0) nodeDef.translation = [pos.x, pos.y, pos.z];
      if (rot.x !== 0 || rot.y !== 0 || rot.z !== 0 || rot.w !== 1) nodeDef.rotation = [rot.x, rot.y, rot.z, rot.w];
      if (scl.x !== 1 || scl.y !== 1 || scl.z !== 1) nodeDef.scale = [scl.x, scl.y, scl.z];
      nodeDefs.push(nodeDef);
      return nodeIdx;
    }
    // Skip lights, cameras, etc.
    return undefined;
  }

  const rootIdx = processNode(root);
  if (rootIdx === undefined) return null;

  // ── Flatten buffer views in accessor order ─────────────────────────────────
  const totalBuffer = Buffer.concat(bufferChunks);
  const base64Data = totalBuffer.toString('base64');

  const bvIndexMap = new Map();
  const uniqueBVs = [];
  accessors.forEach(acc => {
    const bv = acc._view;
    if (!bvIndexMap.has(bv)) {
      bvIndexMap.set(bv, uniqueBVs.length);
      uniqueBVs.push(bv);
    }
  });

  const accessorList = accessors.map(acc => {
    const { _view, ...rest } = acc;
    return { ...rest, bufferView: bvIndexMap.get(_view) };
  });

  const gltf = {
    asset: { version: '2.0', generator: 'ha-floorplan-card/scripts/generate-gltf.mjs' },
    scene: 0,
    scenes: [{ nodes: [rootIdx] }],
    nodes: nodeDefs,
    meshes: meshDefs,
    materials: matDefs,
    accessors: accessorList,
    bufferViews: uniqueBVs.map(({ buffer, byteOffset, byteLength, target }) => ({
      buffer, byteOffset, byteLength, target
    })),
    buffers: [{ byteLength: totalBuffer.byteLength, uri: `data:application/octet-stream;base64,${base64Data}` }],
  };

  return gltf;
}
