import { defineConfig } from 'vite';
import path from 'path';

const target = process.env.VITE_TARGET || 'card';

export default defineConfig({
  plugins: [],
  build: target === 'card' ? {
    lib: {
      entry: path.resolve(__dirname, 'src/main.js'),
      name: 'FloorplanCard',
      fileName: (format) => `floorplan-card.js`,
      formats: ['es'],
    },
    rollupOptions: {
      output: {
        entryFileNames: 'floorplan-card.js'
      }
    }
  } : {
    rollupOptions: {
      input: path.resolve(__dirname, 'editor/index.html'),
    },
    outDir: 'dist/editor',
  }
});
