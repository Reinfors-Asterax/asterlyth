import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const rootEnvDir = path.resolve(import.meta.dirname, '..');
  const env = loadEnv(mode, rootEnvDir, '');
  const backendPort = Number(env.PORT || process.env.PORT) || 3000;
  const backendOrigin = `http://127.0.0.1:${backendPort}`;

  const rootDir = fs.realpathSync.native(import.meta.dirname);

  return {
    root: rootDir,
    plugins: [react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom']
    },
    build: {
      sourcemap: false,
      rollupOptions: {
        input: {
          main: path.resolve(rootDir, 'index.html'),
          admin: path.resolve(rootDir, 'admin.html')
        },
        output: {
          manualChunks(id) {
            const normalized = id.replace(/\\/g, '/');
            if (
              normalized.includes('/node_modules/react/') ||
              normalized.includes('/node_modules/react-dom/') ||
              normalized.includes('/node_modules/scheduler/')
            ) {
              return 'react-vendor';
            }
            if (normalized.includes('/node_modules/lucide-react/')) {
              return 'icons';
            }
            return undefined;
          }
        }
      }
    },
    server: {
      port: 5173,
      proxy: {
        '/api': backendOrigin,
        '/sdk': backendOrigin,
        '/health': backendOrigin
      }
    }
  };
});
