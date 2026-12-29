import { All, Controller, Get, Inject, Res } from "@nestjs/common";
import type { ServerResponse } from "node:http";
import { DatabaseService } from "./database/database.service.js";

@Controller("api")
export class HealthController {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
  ) {}

  @Get("health")
  health() {
    return { status: "ok" };
  }

  @Get("ready")
  async ready(@Res() res: ServerResponse) {
    try {
      await this.database.ready();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok" }));
    } catch {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "unavailable" }));
    }
  }

  @All(["health", "ready"])
  unsupported(@Res() res: ServerResponse) {
    res.writeHead(405, {
      Allow: "GET, HEAD",
      "Content-Type": "application/json",
    });
    res.end(JSON.stringify({ error: "Phương thức không hợp lệ" }));
  }
}
