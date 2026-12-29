import { All, Controller, Inject, Req, Res } from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "node:http";
import { readFile, realpath, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
export const FRONTEND_DIST = Symbol("FRONTEND_DIST");

const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".glb": "model/gltf-binary",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

@Controller()
export class FrontendController {
  constructor(@Inject(FRONTEND_DIST) private readonly dist: string | false) {}

  @All("{*path}")
  async serve(@Req() req: IncomingMessage, @Res() res: ServerResponse) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    const json = (status: number, data: object) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      const path = decodeURIComponent(
        new URL(req.url || "/", "http://localhost").pathname,
      );
      if (path === "/api" || path.startsWith("/api/"))
        return json(404, { error: "API không tồn tại" });
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.setHeader("Allow", "GET, HEAD");
        return json(405, { error: "Phương thức không hợp lệ" });
      }
      if (
        path.includes("\\") ||
        path.includes("\0") ||
        path.split("/").some((p) => p.startsWith("."))
      ) {
        return json(404, { error: "Không tìm thấy" });
      }
      if (!this.dist) return json(404, { error: "Not found" });
      const root = await realpath(this.dist);
      let file = resolve(root, "." + path);
      if (file !== root && !file.startsWith(root + sep))
        return json(404, { error: "Không tìm thấy" });
      try {
        if (!(await stat(file)).isFile()) throw Error("Not a file");
      } catch {
        if (extname(path)) return json(404, { error: "Không tìm thấy" });
        file = resolve(root, "index.html");
      }
      file = await realpath(file);
      if (!file.startsWith(root + sep))
        return json(404, { error: "Không tìm thấy" });
      const data = await readFile(file);
      res.writeHead(200, {
        "Content-Type": mime[extname(file)] || "application/octet-stream",
        "Content-Length": data.length,
        "Cache-Control": "no-cache",
      });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch (error) {
      if (error instanceof URIError)
        return json(400, { error: "URL không hợp lệ" });
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        return json(404, {
          error: "Chưa có giao diện. Chạy npm run build trước.",
        });
      console.error("HTTP request failed", error);
      if (!res.headersSent) json(500, { error: "Lỗi máy chủ" });
      else res.destroy();
    }
  }
}
