/**
 * GLTF model loader with in-memory cache.
 *
 * Usage:
 *   import { loadModel } from './loader.js';
 *   const group = await loadModel('entity-camera');  // returns THREE.Group | null
 *
 * Returns null when the file is absent or fails to load, so callers can fall
 * back to procedural geometry without crashing.
 *
 * Models live in src/assets/models3d/gltf/<name>.gltf.
 * Regenerate with: node scripts/generate-gltf.mjs
 */

import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const _loader = new GLTFLoader();
const _cache = new Map();   // name → Promise<THREE.Group | null>

/**
 * @param {string} name - Filename without extension (e.g. 'entity-camera')
 * @returns {Promise<import('three').Group | null>}
 */
export function loadModel(name) {
  if (_cache.has(name)) return _cache.get(name);

  const promise = new Promise(resolve => {
    // Vite resolves these at build time; in dev they are served as static files.
    const url = new URL(`./gltf/${name}.gltf`, import.meta.url).href;
    _loader.load(
      url,
      gltf => resolve(gltf.scene),
      undefined,
      () => resolve(null)   // missing file or parse error → null (use procedural fallback)
    );
  });

  _cache.set(name, promise);
  return promise;
}

/**
 * Preload a list of model names in parallel.
 * Call once at app startup to avoid per-entity load latency.
 *
 * @param {string[]} names
 */
export function preloadModels(names) {
  names.forEach(name => loadModel(name));
}

/** Clear the cache (useful for hot-reload in dev). */
export function clearModelCache() {
  _cache.clear();
}
