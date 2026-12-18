/**
 * GLTF model loader with in-memory template cache.
 *
 * Always returns a fresh clone of the cached template so multiple entities or
 * furniture items of the same type do not steal each other's Object3D parent,
 * and scene rebuilds never dispose shared cached geometries.
 */

import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const _loader = new GLTFLoader();
const _cache = new Map(); // name → Promise<THREE.Group | null>

function _loadTemplate(name) {
  if (_cache.has(name)) return _cache.get(name);

  const promise = new Promise((resolve) => {
    let url;
    try {
      url = new URL(`./gltf/${name}.gltf`, import.meta.url).href;
    } catch {
      resolve(null);
      return;
    }
    if (!url || url.endsWith('/undefined')) {
      resolve(null);
      return;
    }
    _loader.load(
      url,
      (gltf) => {
        if (gltf?.scene) {
          gltf.scene.traverse((child) => {
            if (child.isMesh && child.geometry) {
              child.geometry.userData = { ...(child.geometry.userData || {}), _sharedGltfGeometry: true };
            }
          });
          resolve(gltf.scene);
        } else {
          resolve(null);
        }
      },
      undefined,
      () => resolve(null) // missing file or parse error → procedural fallback
    );
  });

  _cache.set(name, promise);
  return promise;
}

/**
 * Load a GLTF model by name and return an independent clone.
 *
 * @param {string} name - Filename without extension (e.g. 'entity-camera')
 * @param {{ cloneMaterials?: boolean }} [options]
 * @returns {Promise<import('three').Group | null>}
 */
export async function loadModel(name, { cloneMaterials = false } = {}) {
  const template = await _loadTemplate(name);
  if (!template) return null;

  const clone = template.clone(true);
  clone.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (cloneMaterials && child.material) {
        child.material = Array.isArray(child.material)
          ? child.material.map((m) => m.clone())
          : child.material.clone();
      } else if (child.material) {
        // Mark template materials as shared so rebuildScene won't dispose them
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          m.userData = { ...(m.userData || {}), _sharedGltfMaterial: true };
        });
      }
    }
  });
  return clone;
}

/**
 * Preload a list of model names in parallel.
 * @param {string[]} names
 */
export function preloadModels(names) {
  names.forEach((name) => _loadTemplate(name));
}

/** Clear the cache (useful for hot-reload in dev). */
export function clearModelCache() {
  _cache.clear();
}
