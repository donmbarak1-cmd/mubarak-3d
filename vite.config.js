import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// import.meta.dirname: Node >= 20.11 (Vite 8 requires ^20.19 || >=22.12).
// Replaces __dirname, which the native config loader (future default) will not provide.
const rootDir = import.meta.dirname;

export default defineConfig({
  base: './',
  server: { host: 'localhost', port: 5173, strictPort: true },
  preview: { host: 'localhost', port: 4173, strictPort: true },
  build: {
    target: 'es2018',
    assetsInlineLimit: 4096,
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        viewer: resolve(rootDir, 'viewer.html'),
      },
    },
  },
});
