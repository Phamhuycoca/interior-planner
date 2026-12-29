import type { IncomingMessage, ServerResponse } from "node:http";
import { createOrbitApp } from "../server/bootstrap.js";

// Vercel reuses the Nest application across requests in the same function instance.
let application: ReturnType<typeof createOrbitApp> | undefined;
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  try {
    const app = await (application ??= createOrbitApp(false).catch((error) => {
      application = undefined;
      throw error;
    }));
    app.getHttpAdapter().getInstance()(req, res);
  } catch (error) {
    console.error("NestJS initialization failed", error);
    res.writeHead(503, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ error: "Không khởi tạo được máy chủ" }));
  }
}
