import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://01iverx.github.io/star-map-prints/ on GitHub Pages.
export default defineConfig({
  base: '/star-map-prints/',
  plugins: [react()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
