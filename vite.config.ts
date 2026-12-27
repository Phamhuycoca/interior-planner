import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import orbit from './api/orbit';
import { loadEnv, type ViteDevServer, type PreviewServer } from 'vite';
function mount(server: ViteDevServer | PreviewServer) {
  const env = loadEnv(server.config.mode, server.config.envDir, ['ORBIT_', 'TURSO_']);
  for (const key of ['ORBIT_DB_URL', 'ORBIT_DB_TOKEN', 'ORBIT_SETUP_KEY', 'TURSO_DATABASE_URL', 'TURSO_AUTH_TOKEN']) {
    if (env[key] !== undefined) process.env[key] ??= env[key];
  }
  server.middlewares.use('/api/orbit', orbit);
}

export default defineConfig({
  plugins: [react(), { name: 'orbit-api', configureServer: mount, configurePreviewServer: mount }],
  css: { preprocessorOptions: { scss: { api: 'modern' } } },
  test: { environment: 'node', setupFiles: ['./src/test/setup.ts'] },
});
