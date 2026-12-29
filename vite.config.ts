import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createOrbitApp } from "./server/bootstrap";
import { loadEnv, type ViteDevServer, type PreviewServer } from "vite";
function mount(server: ViteDevServer | PreviewServer) {
  const env = loadEnv(server.config.mode, server.config.envDir, [
    "ORBIT_",
    "TURSO_",
  ]);
  for (const key of [
    "ORBIT_DB_URL",
    "ORBIT_DB_TOKEN",
    "ORBIT_SETUP_KEY",
    "ORBIT_SECURE_COOKIE",
    "TURSO_DATABASE_URL",
    "TURSO_AUTH_TOKEN",
  ]) {
    if (env[key] !== undefined) process.env[key] ??= env[key];
  }
  let application: ReturnType<typeof createOrbitApp> | undefined;
  server.middlewares.use(
    async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
      const path = (req.url || "/").split("?")[0];
      if (path !== "/api" && !path.startsWith("/api/")) return next();
      try {
        const app = await (application ??= createOrbitApp(false).catch(
          (error) => {
            application = undefined;
            throw error;
          },
        ));
        app.getHttpAdapter().getInstance()(req, res);
      } catch (error) {
        console.error("NestJS initialization failed", error);
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Không khởi tạo được máy chủ" }));
      }
    },
  );
  server.httpServer?.once("close", () => {
    void application?.then((app) => app.close()).catch(console.error);
  });
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: "orbit-api",
      configureServer: mount,
      configurePreviewServer: mount,
    },
  ],
  css: { preprocessorOptions: { scss: { api: "modern" } } },
  test: { environment: "node", setupFiles: ["./src/test/setup.ts"] },
});
