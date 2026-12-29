import { createOrbitApp } from "./bootstrap.js";
import { DatabaseService } from "./database/database.service.js";

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw Error("PORT phải từ 1 đến 65535");
const host = process.env.HOST || "127.0.0.1";
const app = await createOrbitApp();
try {
  await app.get(DatabaseService).ready();
  const server = app.getHttpServer();
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  app.enableShutdownHooks(["SIGINT", "SIGTERM"]);
  await app.listen(port, host);
  console.log(`Orbit NestJS: http://${host}:${port}`);
} catch (error) {
  await app.close();
  console.error(error);
  process.exitCode = 1;
}
