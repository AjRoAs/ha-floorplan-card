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

// ─── Furniture archetypes (all grounded at y = 0, centered in X/Z) ──────────

function makeBox(name, w, h, d, color) {
  const grp = new THREE.Group();
  grp.name = name;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05 })
  );
  mesh.name = 'body';
  mesh.position.y = h / 2;
  grp.add(mesh);
  return grp;
}

function makeSofa() {
  const grp = new THREE.Group();
  grp.name = 'furniture-sofa';
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.85 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x9c8468, roughness: 0.85 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.5 });

  // Base + seat cushion
  const base = new THREE.Mesh(new THREE.BoxGeometry(180, 26, 75), fabricMat);
  base.name = 'base';
  base.position.set(0, 18, 4);
  grp.add(base);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(164, 14, 65), cushionMat);
  seat.name = 'seat';
  seat.position.set(0, 38, 6);
  grp.add(seat);

  // Backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(184, 52, 20), fabricMat);
  back.name = 'back';
  back.position.set(0, 56, -30);
  grp.add(back);

  // Arms
  const armL = new THREE.Mesh(new THREE.BoxGeometry(18, 52, 82), fabricMat);
  armL.name = 'arm-left';
  armL.position.set(-91, 31, 0);
  grp.add(armL);

  const armR = armL.clone();
  armR.name = 'arm-right';
  armR.position.x = 91;
  grp.add(armR);

  // Legs
  for (const [lx, lz, tag] of [[-90, -34, 'fl'], [90, -34, 'fr'], [-90, 34, 'bl'], [90, 34, 'br']]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 8), legMat);
    leg.name = `leg-${tag}`;
    leg.position.set(lx, 3, lz);
    grp.add(leg);
  }

  return grp;
}

function makeBed() {
  const grp = new THREE.Group();
  grp.name = 'furniture-bed';
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0x9ea8c8, roughness: 0.75 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x6b5c44, roughness: 0.6 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f8, roughness: 0.85 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(160, 28, 200), frameMat);
  base.name = 'base';
  base.position.y = 14;
  grp.add(base);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(152, 24, 190), mattressMat);
  mattress.name = 'mattress';
  mattress.position.set(0, 40, 2);
  grp.add(mattress);

  const head = new THREE.Mesh(new THREE.BoxGeometry(160, 85, 10), frameMat);
  head.name = 'headboard';
  head.position.set(0, 42.5, -95);
  grp.add(head);

  const pillowL = new THREE.Mesh(new THREE.BoxGeometry(58, 12, 34), pillowMat);
  pillowL.name = 'pillow-left';
  pillowL.position.set(-36, 56, -70);
  grp.add(pillowL);

  const pillowR = pillowL.clone();
  pillowR.name = 'pillow-right';
  pillowR.position.x = 36;
  grp.add(pillowR);

  return grp;
}

function makeBathtub() {
  const grp = new THREE.Group();
  grp.name = 'furniture-bathtub';
  const waterMat = new THREE.MeshStandardMaterial({ color: 0xcce8f4, roughness: 0.15, metalness: 0.1 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.15, metalness: 0.15 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc0c8d0, roughness: 0.2, metalness: 0.85 });

  const outer = new THREE.Mesh(new THREE.BoxGeometry(75, 55, 175), frameMat);
  outer.name = 'shell';
  outer.position.y = 27.5;
  grp.add(outer);

  const inner = new THREE.Mesh(new THREE.BoxGeometry(63, 6, 160), waterMat);
  inner.name = 'basin';
  inner.position.y = 53;
  grp.add(inner);

  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 14, 10), metalMat);
  faucet.name = 'faucet';
  faucet.position.set(0, 62, -80);
  grp.add(faucet);

  return grp;
}

function makeTableRect() {
  const grp = new THREE.Group();
  grp.name = 'furniture-table-rect';
  const topMat = new THREE.MeshStandardMaterial({ color: 0x8b6914, roughness: 0.55, metalness: 0.05 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x5c4410, roughness: 0.6 });

  const top = new THREE.Mesh(new THREE.BoxGeometry(120, 6, 80), topMat);
  top.name = 'top';
  top.position.y = 72;
  grp.add(top);

  for (const [lx, lz, tag] of [[-52, -32, 'fl'], [52, -32, 'fr'], [-52, 32, 'bl'], [52, 32, 'br']]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(6, 69, 6), legMat);
    leg.name = `leg-${tag}`;
    leg.position.set(lx, 34.5, lz);
    grp.add(leg);
  }
  return grp;
}

function makeTableRound() {
  const grp = new THREE.Group();
  grp.name = 'furniture-table-round';
  const topMat = new THREE.MeshStandardMaterial({ color: 0x8b6914, roughness: 0.55, metalness: 0.05 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x5c4410, roughness: 0.6 });

  const top = new THREE.Mesh(new THREE.CylinderGeometry(45, 45, 5, 20), topMat);
  top.name = 'top';
  top.position.y = 72.5;
  grp.add(top);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 66, 12), legMat);
  pole.name = 'pedestal';
  pole.position.y = 37;
  grp.add(pole);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 4, 16), legMat);
  foot.name = 'base';
  foot.position.y = 2;
  grp.add(foot);
  return grp;
}

function makeChair() {
  const grp = new THREE.Group();
  grp.name = 'furniture-chair';
  const mat = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.65 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(48, 5, 46), mat);
  seat.name = 'seat';
  seat.position.y = 45;
  grp.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(46, 36, 5), mat);
  back.name = 'back';
  back.position.set(0, 64, -20.5);
  grp.add(back);

  for (const [lx, lz, tag] of [[-20, -19, 'fl'], [20, -19, 'fr'], [-20, 19, 'bl'], [20, 19, 'br']]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(4.5, 43, 4.5), mat);
    leg.name = `leg-${tag}`;
    leg.position.set(lx, 21.5, lz);
    grp.add(leg);
  }
  return grp;
}

function makeWardrobe() {
  const grp = new THREE.Group();
  grp.name = 'furniture-wardrobe';
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.65 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xd0d4dc, roughness: 0.25, metalness: 0.8 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(200, 220, 60), bodyMat);
  body.name = 'body';
  body.position.y = 110;
  grp.add(body);

  for (const [hx, tag] of [[-8, 'left'], [8, 'right']]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(2.5, 22, 3), handleMat);
    handle.name = `handle-${tag}`;
    handle.position.set(hx, 115, 31.5);
    grp.add(handle);
  }
  return grp;
}

function makeToilet() {
  const grp = new THREE.Group();
  grp.name = 'furniture-toilet';
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.15, metalness: 0.05 });

  const tank = new THREE.Mesh(new THREE.BoxGeometry(38, 42, 18), ceramic);
  tank.name = 'tank';
  tank.position.set(0, 56, -22);
  grp.add(tank);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(14, 12, 38, 14), ceramic);
  pedestal.name = 'pedestal';
  pedestal.position.set(0, 19, 4);
  grp.add(pedestal);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(18, 15, 10, 16), ceramic);
  bowl.name = 'bowl';
  bowl.position.set(0, 39, 8);
  grp.add(bowl);

  return grp;
}

function makeSink() {
  const grp = new THREE.Group();
  grp.name = 'furniture-sink';
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0xdce1e8, roughness: 0.4 });
  const basinMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.12 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xbec6cf, roughness: 0.2, metalness: 0.85 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(52, 74, 42), cabinetMat);
  cabinet.name = 'cabinet';
  cabinet.position.y = 37;
  grp.add(cabinet);

  const top = new THREE.Mesh(new THREE.BoxGeometry(56, 10, 46), basinMat);
  top.name = 'basin';
  top.position.y = 79;
  grp.add(top);

  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 12, 10), metalMat);
  faucet.name = 'faucet';
  faucet.position.set(0, 90, -16);
  grp.add(faucet);

  return grp;
}

function makePlant() {
  const grp = new THREE.Group();
  grp.name = 'furniture-plant';
  const potMat = new THREE.MeshStandardMaterial({ color: 0xb3663e, roughness: 0.8 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.75 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2a6133, roughness: 0.8 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(16, 12, 30, 14), potMat);
  pot.name = 'pot';
  pot.position.y = 15;
  grp.add(pot);

  const crown1 = new THREE.Mesh(new THREE.SphereGeometry(22, 12, 10), leafMat);
  crown1.name = 'foliage-main';
  crown1.position.y = 54;
  grp.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.SphereGeometry(16, 10, 8), leafDark);
  crown2.name = 'foliage-top';
  crown2.position.set(6, 74, -4);
  grp.add(crown2);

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
write('furniture-wardrobe', makeWardrobe());
write('furniture-table-rect', makeTableRect());
write('furniture-table-round', makeTableRound());
write('furniture-chair',   makeChair());
write('furniture-toilet',  makeToilet());
write('furniture-sink',    makeSink());
write('furniture-plant',   makePlant());
write('furniture-rug',     makeBox('furniture-rug', 200, 2, 140, 0x9b59b6));
write('furniture-custom',  makeBox('furniture-custom', 100, 80, 100, 0x607d8b));

console.log('\nDone. Edit the .gltf files in Blender or any 3D tool.\n');
