import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the app can be deployed to any sub-path (GitHub Pages, etc.)
// and so the service worker + manifest resolve correctly.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  server: {
    port: 5173,
  },
});
