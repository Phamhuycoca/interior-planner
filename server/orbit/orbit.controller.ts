import { All, Controller, HttpCode, Inject, Post, Req, Res } from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "node:http";
import { OrbitService } from "./orbit.service.js";

@Controller("api/orbit")
export class OrbitController {
  constructor(@Inject(OrbitService) private readonly orbit: OrbitService) {}

  @Post()
  @HttpCode(200)
  execute(@Req() req: IncomingMessage, @Res() res: ServerResponse) {
    return this.orbit.execute(req, res);
  }

  @All()
  unsupported(@Res() res: ServerResponse) {
    res.writeHead(405, {
      Allow: "POST",
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify({ error: "Chỉ hỗ trợ POST" }));
  }
}
