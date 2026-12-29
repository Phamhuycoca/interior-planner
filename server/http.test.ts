import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createOrbitApp } from "./bootstrap";
import { DatabaseService } from "./database/database.service";

describe("NestJS backend", () => {
  let dir: string;
  let base: string;
  let cookie = "";
  let web: Awaited<ReturnType<typeof createOrbitApp>>;
  async function call(body: object, authenticated = true) {
    return fetch(base + "/api/orbit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-orbit": "1",
        ...(authenticated ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    });
  }
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "orbit-server-"));
    vi.stubEnv(
      "ORBIT_DB_URL",
      "file:" + join(dir, "test.sqlite").replaceAll("\\", "/"),
    );
    vi.stubEnv("ORBIT_SETUP_KEY", "integration-setup");
    vi.stubEnv("ORBIT_SECURE_COOKIE", "true");
    await writeFile(join(dir, "index.html"), "<html>Orbit</html>");
    await writeFile(join(dir, ".env"), "PRIVATE");
    web = await createOrbitApp(dir);
    await web.listen(0, "127.0.0.1");
    base = await web.getUrl();
  });
  afterAll(async () => {
    if (web) await web.close();
    vi.unstubAllEnvs();
    // Some Windows libSQL builds retain native handles until the worker exits.
    await rm(dir, { recursive: true, force: true }).catch(
      (error: NodeJS.ErrnoException) => {
        if (process.platform !== "win32" || error.code !== "EBUSY") throw error;
      },
    );
  });
  it("serves health, readiness, SPA routes and rejects unknown APIs/private files", async () => {
    expect(await (await fetch(base + "/api/health")).json()).toEqual({
      status: "ok",
    });
    expect((await fetch(base + "/api/ready")).status).toBe(200);
    expect(await (await fetch(base + "/sales/projects")).text()).toContain(
      "Orbit",
    );
    expect((await fetch(base + "/api/missing")).status).toBe(404);
    expect((await fetch(base + "/.env")).status).toBe(404);
    expect((await fetch(base + "/missing.js")).status).toBe(404);
    expect((await fetch(base + "/api/orbit")).status).toBe(405);
    expect((await fetch(base + "/%FF")).status).toBe(400);
    expect(await (await fetch(base + "/", { method: "HEAD" })).text()).toBe("");
  });
  it("initializes, persists the admin, authenticates and revokes sessions", async () => {
    expect(await (await call({ op: "read" })).json()).toEqual({ setup: true });
    const denied = await call({
      op: "setup",
      name: "admin",
      password: "test-password-123",
      secret: "wrong",
    });
    expect(denied.status).toBe(400);
    const setup = await call({
      op: "setup",
      name: "admin",
      password: "test-password-123",
      secret: "integration-setup",
    });
    expect(setup.status).toBe(200);
    expect(setup.headers.get("set-cookie")).toContain("HttpOnly");
    expect(setup.headers.get("set-cookie")).toContain("Secure");
    cookie = setup.headers.get("set-cookie")!.split(";")[0];
    expect((await setup.json()).user.role).toBe("Quản trị");
    await web.get(DatabaseService).close();
    expect((await (await call({ op: "read" })).json()).user.name).toBe("admin");
    expect(await (await call({ op: "read" }, false)).json()).toEqual({
      login: true,
    });
    expect(await (await call({ op: "logout" })).json()).toEqual({
      login: true,
    });
    expect(await (await call({ op: "read" })).json()).toEqual({ login: true });
    const login = await call(
      { op: "login", name: "admin", password: "test-password-123" },
      false,
    );
    expect((await login.json()).user.name).toBe("admin");
  });
  it("rejects malformed requests and cross-origin writes", async () => {
    expect((await call([])).status).toBe(400);
    const response = await fetch(base + "/api/orbit", {
      method: "POST",
      headers: { "x-orbit": "1", Origin: "https://another.example" },
      body: '{"op":"read"}',
    });
    expect(response.status).toBe(400);
  });

  it("reports database failures without exposing details", async () => {
    const probe = vi
      .spyOn(web.get(DatabaseService), "ready")
      .mockRejectedValueOnce(new Error("private connection details"));
    try {
      const response = await fetch(base + "/api/ready");
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ status: "unavailable" });
      expect((await fetch(base + "/api/health")).status).toBe(200);
    } finally {
      probe.mockRestore();
    }
  });
});
