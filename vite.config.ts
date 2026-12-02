import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  root: resolve(__dirname, 'web'),
  publicDir: resolve(__dirname, 'web/public'),
  plugins: [react()],
  build: {
    outDir: resolve(__dirname, 'src/public'),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'web/index.html'),
        docs: resolve(__dirname, 'web/docs.html'),
        share: resolve(__dirname, 'web/share.html'),
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
      '/share/': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
});
