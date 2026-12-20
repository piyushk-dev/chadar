import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const target = process.env.CHADAR_API || 'http://localhost:8787';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: { '/api': { target, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') } },
  },
  build: { chunkSizeWarningLimit: 1500 },
});
