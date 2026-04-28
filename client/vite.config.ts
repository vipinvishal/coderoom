import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // npm workspaces hoists all packages to root node_modules/ — client/node_modules/ never exists.
  // Point cacheDir into root node_modules so Vite can create and find its pre-bundle cache.
  cacheDir: '../node_modules/.vite/client',
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'yjs',
      'y-monaco',
      'socket.io-client',
      '@monaco-editor/react',
    ],
  },
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
      },
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/auth': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
