import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import wasm from 'vite-plugin-wasm';
import topLevelAwait from 'vite-plugin-top-level-await';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      // Base path for production (served from /skelcad/ on server)
      base: mode === 'production' ? '/skelcad/' : '/',
      server: {
        port: 3001,
        host: '0.0.0.0',
        proxy: {
          '/api/minimax': {
            target: 'https://api.minimax.io',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api\/minimax/, '/anthropic'),
            headers: {
              'x-api-key': env.MINIMAX_API_KEY || ''
            }
          }
        }
      },
      plugins: [
        react(),
        wasm(),
        topLevelAwait()
      ],
      optimizeDeps: {
        exclude: ['@skelcad/wasm-engine']
      },
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
