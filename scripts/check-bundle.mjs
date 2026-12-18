#!/usr/bin/env node
/**
 * Bundle guard for the HA card build (dist/):
 *  - the initial load (entry + chunks it imports statically, transitively) must stay ≤ 400 kB raw
 *  - Three.js must not be part of that initial load (only reachable through dynamic import())
 *  - every chunk must be imported with a relative './' specifier so it resolves next to the
 *    entry via import.meta.url, whether served from /hacsfiles/... or /local/...
 */
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve(process.argv[2] || 'dist');
const ENTRY = 'floorplan-card.js';
const LIMIT = 400 * 1024;
const THREE_MARKERS = ['WebGLRenderer', 'THREE.WebGLRenderer', 'three.module'];

const read = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
const staticImports = (code) =>
  [...code.matchAll(/(?:^|[;\n])\s*import\s*(?:[\w*${}\s,]+from\s*)?["']([^"']+)["']/g)].map((m) => m[1]);
const dynamicImports = (code) => [...code.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);

const errors = [];
const seen = new Set();
const queue = [ENTRY];
let total = 0;
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  const code = read(file);
  total += Buffer.byteLength(code);
  if (THREE_MARKERS.some((m) => code.includes(m))) errors.push(`Three.js found in initial chunk ${file}`);
  for (const spec of [...staticImports(code), ...dynamicImports(code)]) {
    if (!spec.startsWith('./')) {
      if (!/^[a-z]+:/.test(spec)) errors.push(`${file}: non-relative chunk import "${spec}"`);
      continue;
    }
    if (staticImports(code).includes(spec)) queue.push(spec.slice(2));
  }
}

const allJs = fs.readdirSync(DIST).filter((f) => f.endsWith('.js'));
const lazy = allJs.filter((f) => !seen.has(f));
const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
console.log(`initial load: ${[...seen].join(', ')} = ${kb(total)} (limit ${kb(LIMIT)})`);
console.log(`lazy chunks:  ${lazy.map((f) => `${f} (${kb(fs.statSync(path.join(DIST, f)).size)})`).join(', ') || 'none'}`);
if (total > LIMIT) errors.push(`initial load ${kb(total)} exceeds ${kb(LIMIT)}`);
if (!lazy.some((f) => THREE_MARKERS.some((m) => read(f).includes(m)))) errors.push('no lazy chunk contains Three.js (3D view not split?)');

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log('✓ bundle checks passed');
