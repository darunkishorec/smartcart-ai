import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  // On Vercel the admin app is served under /admin (see root vercel.json);
  // locally it stays at the dev-server root.
  base: process.env.VERCEL ? '/admin/' : '/',
  plugins: [react()],
  server: {
    port: 5174,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 700,
  },
});
