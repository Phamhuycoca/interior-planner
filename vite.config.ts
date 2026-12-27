import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import orbit from './api/orbit';
import type { ViteDevServer, PreviewServer } from 'vite';
function mount(server: ViteDevServer | PreviewServer) {
  server.middlewares.use('/api/orbit', orbit);
}

export default defineConfig({
  plugins: [react(), { name: 'orbit-api', configureServer: mount, configurePreviewServer: mount }],
  css: { preprocessorOptions: { scss: { api: 'modern' } } },
  test: { environment: 'node', setupFiles: ['./src/test/setup.ts'] },
});
