import { defineConfig } from 'vite';
import path from 'path';
import fs from 'fs';

const rootDir = import.meta.dirname;
const target = process.env.VITE_TARGET || 'card';
const isEditor = target === 'editor';
const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8'));

export default defineConfig({
  root: isEditor ? path.resolve(rootDir, 'editor') : rootDir,
  base: isEditor ? './' : '/',
  plugins: [],
  define: {
    __CARD_VERSION__: JSON.stringify(pkg.version),
  },
  build: isEditor
    ? {
        outDir: path.resolve(rootDir, 'dist/editor'),
        emptyOutDir: true,
        chunkSizeWarningLimit: 1000,
        rolldownOptions: {
          input: path.resolve(rootDir, 'editor/index.html'),
        },
      }
    : {
        outDir: path.resolve(rootDir, 'dist'),
        emptyOutDir: true,
        chunkSizeWarningLimit: 1500,
        lib: {
          entry: path.resolve(rootDir, 'src/main.js'),
          name: 'FloorplanCard',
          fileName: () => 'floorplan-card.js',
          formats: ['es'],
        },
        rolldownOptions: {
          output: {
            entryFileNames: 'floorplan-card.js',
            // Flat names: HACS downloads every .js release asset into one directory,
            // and the entry resolves chunks relative to import.meta.url.
            chunkFileNames: 'floorplan-card-[name]-[hash].js',
          },
        },
      },
});
