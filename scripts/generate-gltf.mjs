/**
 * generate-gltf.mjs
 *
 * Generates .gltf files for fixed-geometry entities and furniture archetypes.
 * Output: src/assets/models3d/gltf/<name>.gltf
 *
 * Usage: node scripts/generate-gltf.mjs
 *
 * After generation, designers can open the .gltf files in Blender (File > Import > GLTF)
 * to replace geometry with detailed models. The runtime loader uses these files
 * with fallback to procedural generation if absent.
 */

import { mkdirSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import * as THREE from 'three';
import { sceneToGltf } from './lib/gltf-writer.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, '../src/assets/models3d/gltf');

mkdirSync(OUT_DIR, { recursive: true });

function write(name, group) {
  const gltf = sceneToGltf(group);
  if (!gltf) { console.warn(`  skip ${name} — empty scene`); return; }
  const path = join(OUT_DIR, `${name}.gltf`);
  writeFileSync(path, JSON.stringify(gltf, null, 2));
  const meshCount = gltf.meshes?.length ?? 0;
  console.log(`  ✓ ${name}.gltf  (${meshCount} mesh${meshCount !== 1 ? 'es' : ''})`);
}

// ─── Entities ────────────────────────────────────────────────────────────────

function makeCamera() {
  const grp = new THREE.Group();
  grp.name = 'entity-camera';

  // Body
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(15, 8, 10),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5, metalness: 0.3 })
  );
  body.name = 'body';
  grp.add(body);

  // Lens housing
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 4, 5, 16),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.6 })
  );
  lens.name = 'lens';
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 7;
  grp.add(lens);

  // LED indicator
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(1, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x00ff00, emissive: 0x00ff00, roughness: 0.2 })
  );
  led.name = 'led';
  led.position.set(5, 2, 5.5);
  grp.add(led);

  return grp;
}

function makeSensor(color = 0xcccccc) {
  const grp = new THREE.Group();
  grp.name = 'entity-sensor';

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(5, 5, 3, 24),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.1 })
  );
  disc.name = 'disc';
  disc.rotation.x = Math.PI / 2;
  grp.add(disc);

  return grp;
}

function makeClimate() {
  const grp = new THREE.Group();
  grp.name = 'entity-climate';

  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(22, 30, 4),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4, metalness: 0.0 })
  );
  panel.name = 'panel';
  grp.add(panel);

  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(8, 8, 2, 24),
    new THREE.MeshStandardMaterial({ color: 0x607d8b, roughness: 0.3, metalness: 0.2 })
  );
  dial.name = 'dial';
  dial.rotation.x = Math.PI / 2;
  dial.position.z = 3;
  grp.add(dial);

  return grp;
}

function makeLightBulb() {
  const grp = new THREE.Group();
  grp.name = 'entity-light-bulb';

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(8, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffd27f, roughness: 0.3, metalness: 0.0 })
  );
  sphere.name = 'bulb';
  grp.add(sphere);

  return grp;
}

// ─── Furniture archetypes ────────────────────────────────────────────────────

function makeBox(name, w, h, d, color) {
  const grp = new THREE.Group();
  grp.name = name;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05 })
  );
  mesh.name = 'body';
  grp.add(mesh);
  return grp;
}

function makeCylinder(name, radius, height, color) {
  const grp = new THREE.Group();
  grp.name = name;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05 })
  );
  mesh.name = 'body';
  grp.add(mesh);
  return grp;
}

function makeSofa() {
  const grp = new THREE.Group();
  grp.name = 'furniture-sofa';
  const mat = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.8 });

  // Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(200, 45, 70), mat);
  seat.name = 'seat';
  seat.position.y = 22.5;
  grp.add(seat);

  // Back
  const back = new THREE.Mesh(new THREE.BoxGeometry(200, 40, 20), mat);
  back.name = 'back';
  back.position.set(0, 62, -25);
  grp.add(back);

  // Left arm
  const armL = new THREE.Mesh(new THREE.BoxGeometry(20, 60, 70), mat);
  armL.name = 'arm-left';
  armL.position.set(-90, 30, 0);
  grp.add(armL);

  // Right arm
  const armR = armL.clone();
  armR.name = 'arm-right';
  armR.position.x = 90;
  grp.add(armR);

  return grp;
}

function makeBed() {
  const grp = new THREE.Group();
  grp.name = 'furniture-bed';
  const mat = new THREE.MeshStandardMaterial({ color: 0x9ea8c8, roughness: 0.7 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x6b5c44, roughness: 0.6 });

  // Base
  const base = new THREE.Mesh(new THREE.BoxGeometry(160, 30, 210), frameMat);
  base.name = 'base';
  base.position.y = 15;
  grp.add(base);

  // Mattress
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(155, 25, 200), mat);
  mattress.name = 'mattress';
  mattress.position.y = 42;
  grp.add(mattress);

  // Headboard
  const head = new THREE.Mesh(new THREE.BoxGeometry(160, 60, 10), frameMat);
  head.name = 'headboard';
  head.position.set(0, 50, -100);
  grp.add(head);

  return grp;
}

function makeBathtub() {
  const grp = new THREE.Group();
  grp.name = 'furniture-bathtub';
  const mat = new THREE.MeshStandardMaterial({ color: 0xcce8f4, roughness: 0.2, metalness: 0.1 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.2 });

  // Outer shell
  const outer = new THREE.Mesh(new THREE.BoxGeometry(75, 55, 175), frameMat);
  outer.name = 'shell';
  outer.position.y = 27.5;
  grp.add(outer);

  // Inner basin (slightly smaller)
  const inner = new THREE.Mesh(new THREE.BoxGeometry(65, 40, 165), mat);
  inner.name = 'basin';
  inner.position.y = 35;
  grp.add(inner);

  return grp;
}

// ─── Generate all models ─────────────────────────────────────────────────────

console.log('\nGenerating GLTF models → src/assets/models3d/gltf/\n');

// Entities
write('entity-camera',     makeCamera());
write('entity-sensor',     makeSensor(0xcccccc));
write('entity-sensor-temp',    makeSensor(0xef4444));
write('entity-sensor-motion',  makeSensor(0x3b82f6));
write('entity-climate',   makeClimate());
write('entity-light-bulb', makeLightBulb());

// Furniture
write('furniture-sofa',    makeSofa());
write('furniture-bed',     makeBed());
write('furniture-bathtub', makeBathtub());
write('furniture-wardrobe', makeBox('furniture-wardrobe', 200, 220, 60, 0x8b7355));
write('furniture-table-rect', makeBox('furniture-table-rect', 120, 75, 80, 0x8b6914));
write('furniture-table-round', makeCylinder('furniture-table-round', 45, 75, 0x8b6914));
write('furniture-chair',   makeBox('furniture-chair', 50, 80, 50, 0x8b7355));
write('furniture-toilet',  makeBox('furniture-toilet', 40, 40, 65, 0xe8e8e8));
write('furniture-sink',    makeBox('furniture-sink', 55, 85, 45, 0xe8e8e8));
write('furniture-plant',   makeCylinder('furniture-plant', 20, 100, 0x3a7d44));
write('furniture-rug',     makeBox('furniture-rug', 200, 2, 140, 0x9b59b6));
write('furniture-custom',  makeBox('furniture-custom', 100, 80, 100, 0x607d8b));

console.log('\nDone. Edit the .gltf files in Blender or any 3D tool.\n');
