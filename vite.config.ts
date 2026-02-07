import path from 'path';
import fs from 'fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { taskWriterPlugin } from './vite-plugin-task-writer';

// Thingi10K dataset location
const THINGI10K_PATH = path.resolve(__dirname, 'Thingi10K');

// Plugin to serve Thingi10K raw_meshes files
function thingi10kPlugin(): Plugin {
  return {
    name: 'thingi10k-serve',
    configureServer(server) {
      server.middlewares.use('/Thingi10K', (req, res, next) => {
        const filePath = path.join(THINGI10K_PATH, req.url || '');
        if (fs.existsSync(filePath)) {
          const stat = fs.statSync(filePath);
          if (stat.isFile()) {
            res.setHeader('Content-Type', 'application/octet-stream');
            res.setHeader('Content-Length', stat.size.toString());
            fs.createReadStream(filePath).pipe(res);
            return;
          }
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');

  return {
    base: mode === 'production' ? '/skelhub/' : '/',

    server: {
      port: 5173, // NodePrint dev server
      host: '0.0.0.0',
      strictPort: false, // Найти свободный порт если 5173 занят
      fs: {
        // Allow serving files from Thingi10K folder
        allow: ['.', THINGI10K_PATH],
      },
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

    plugins: [react(), taskWriterPlugin(), thingi10kPlugin()],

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
