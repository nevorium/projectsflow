import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs, so the build works from any static host or sub-path.
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  // Only the worker imports it, so Vite would find it late and reload the page mid-game.
  optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
  assetsInclude: ['**/*.task'],
  // The game needs HTTPS or localhost for the camera; tunnels and dev containers use other hosts.
  server: { host: true, allowedHosts: true },
  preview: { host: true, allowedHosts: true },
});
