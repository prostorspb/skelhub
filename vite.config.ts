import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { taskWriterPlugin } from './vite-plugin-task-writer';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');

  return {
    base: mode === 'production' ? '/nodeprint/' : '/',

    server: {
      port: 5173, // NodePrint dev server
      host: '0.0.0.0',
      strictPort: false, // Найти свободный порт если 5173 занят
      proxy: {
        // SKELCAD Engine API
        '/api/v1': {
          target: env.VITE_SKELCAD_URL || 'http://localhost:8080',
          changeOrigin: true,
        },
        // MiniMax AI API (Anthropic-compatible)
        '/api/minimax': {
          target: 'https://api.minimax.io',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/minimax/, '/anthropic'),
          headers: {
            'x-api-key': env.MINIMAX_API_KEY || '',
          },
        },
      },
    },

    plugins: [react(), taskWriterPlugin()],

    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },

    build: {
      outDir: 'dist',
      sourcemap: true,
    },
  };
});
