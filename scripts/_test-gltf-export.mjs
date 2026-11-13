// Debug: step by step
import * as THREE from 'three';
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');

const scene = new THREE.Scene();
scene.add(new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshBasicMaterial({ color: 0x333333 })
));

process.stderr.write('parse start\n');

const exporter = new GLTFExporter();
const writePromise = new Promise((resolve, reject) => {
  exporter.parse(scene, d => { process.stderr.write('done!\n'); resolve(d); },
    e => { process.stderr.write('error: ' + e + '\n'); reject(e); },
    { binary: false });
});

process.stderr.write('waiting...\n');
// Keep process alive
const timer = setInterval(() => process.stderr.write('tick\n'), 100);
writePromise.then(gltf => {
  clearInterval(timer);
  process.stderr.write('gltf keys: ' + Object.keys(gltf).join(', ') + '\n');
}).catch(e => {
  clearInterval(timer);
  process.stderr.write('catch: ' + e + '\n');
});
