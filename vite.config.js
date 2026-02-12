import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  plugins: [],
  build: {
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
  }
});
