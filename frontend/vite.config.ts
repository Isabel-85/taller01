import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Solo en desarrollo: /auth -> NestJS. Evita tocar CORS y el backend.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/auth': { target: 'http://127.0.0.1:3000', changeOrigin: true },
      '/rol': { target: 'http://127.0.0.1:3000', changeOrigin: true },
      '/persona': { target: 'http://127.0.0.1:3000', changeOrigin: true },
    },
  },
});
