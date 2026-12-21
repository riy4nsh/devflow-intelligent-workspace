import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const CONFIG_DIR = path.dirname(fileURLToPath(import.meta.url));
const APPROVED_PUBLIC_KEYS = new Set(['API_BASE_URL', 'CLIENT_URL', 'APP_URL']);

function loadApprovedRootPublicEnv(): Record<string, string> {
  const rootEnvPath = path.resolve(CONFIG_DIR, '../.env');
  const values: Record<string, string> = {};

  if (fs.existsSync(rootEnvPath)) {
    const lines = fs.readFileSync(rootEnvPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIndex = line.indexOf('=');
      if (eqIndex <= 0) continue;
      const key = line.slice(0, eqIndex).trim();
      if (!APPROVED_PUBLIC_KEYS.has(key)) continue;
      const value = line.slice(eqIndex + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      values[key] = value;
    }
  }

  for (const key of APPROVED_PUBLIC_KEYS) {
    if (process.env[key]) {
      values[key] = process.env[key]!;
    }
  }

  return values;
}

export default defineConfig(({ command }) => {
  const publicEnv = loadApprovedRootPublicEnv();
  const proxyTarget = publicEnv.APP_URL || 'http://localhost:5000';
  // Dev mode mein same-origin proxy use karo taaki port ya 127.0.0.1/localhost mismatch par cookies aur CORS na tootein
  const apiBaseUrl =
    command === 'serve' ? '/api/v1' : publicEnv.API_BASE_URL || '/api/v1';

  let devPort = 5173;
  if (publicEnv.CLIENT_URL) {
    try {
      const parsed = new URL(publicEnv.CLIENT_URL);
      if (parsed.port) {
        devPort = Number(parsed.port);
      }
    } catch {
      devPort = 5173;
    }
  }

  return {
    plugins: [react()],
    // Root .env ka koi bhi secret client bundle mein auto-expose na ho isliye empty rakha hai
    envPrefix: [],
    define: {
      __DEVFLOW_API_BASE_URL__: JSON.stringify(apiBaseUrl),
    },
    server: {
      port: devPort,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-query': [
              '@tanstack/react-query',
              'react-hook-form',
              '@hookform/resolvers',
              'zod',
            ],
            'vendor-charts': ['recharts'],
            'vendor-dnd': ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
          },
        },
      },
    },
  };
});
