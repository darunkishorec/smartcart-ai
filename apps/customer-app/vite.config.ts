import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    // Raise the chunk warning threshold slightly; route-level lazy
    // loading keeps initial bundles small (see App.tsx).
    chunkSizeWarningLimit: 700,
  },
});
