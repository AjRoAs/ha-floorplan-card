import { defineConfig } from 'vite';
import path from 'path';

const rootDir = import.meta.dirname;
const target = process.env.VITE_TARGET || 'card';
const isEditor = target === 'editor';

export default defineConfig({
  root: isEditor ? path.resolve(rootDir, 'editor') : rootDir,
  base: isEditor ? './' : '/',
  plugins: [],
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
            codeSplitting: false,
          },
        },
      },
});
