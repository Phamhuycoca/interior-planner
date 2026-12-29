import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { AppModule } from "./app.module.js";

export async function createOrbitApp(dist: string | false = resolve("dist")) {
  // Orbit reads the stream itself to retain its JSON limit and serverless body support.
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(dist),
    {
      bodyParser: false,
      logger: false,
      abortOnError: false,
    },
  );
  app.getHttpAdapter().getInstance().disable("x-powered-by");
  app.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Cache-Control", "no-store");
    // Reject malformed encoding before Express matches routes.
    try {
      decodeURIComponent(req.url || "/");
    } catch {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "URL không hợp lệ" }));
      return;
    }
    next();
  });
  await app.init();
  return app;
}
