import { Inject, Injectable } from "@nestjs/common";
import { DatabaseService, ORBIT_TABLE } from "../database/database.service.js";
import { page, pages, allowed } from "../../src/routers/routes.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { databaseConfig } from "../databaseConfig.js";
import { tmpdir } from "node:os";
import { readFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import {
  dashboardCards,
  by,
  check,
  find,
  refs,
  title,
  status,
  validate,
  validateLedger,
  qty,
  date,
  mat,
  wh,
  stock,
  today,
  project,
  lines,
  type Row,
  type DB,
} from "../../src/modules/records/domain.js";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
function password(s: string, salt = randomBytes(16).toString("hex")) {
  check(
    typeof s === "string" && s.length >= 8 && s.length <= 256,
    "Mật khẩu từ 8 đến 256 ký tự",
  );
  return salt + ":" + scryptSync(s, salt, 32).toString("hex");
}
type State = {
  rows: DB;
  sessions: { key: string; uid: string; end: number }[];
  layout: Record<string, any>;
};
@Injectable()
export class OrbitService {
  private readonly failures = new Map<string, number[]>();
  constructor(
    @Inject(DatabaseService) private readonly databaseService: DatabaseService,
  ) {}

  async execute(req: IncomingMessage & { body?: any }, res: ServerResponse) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    try {
      check(
        req.method === "POST" && req.headers["x-orbit"] === "1",
        "Yêu cầu không hợp lệ",
      );
      if (req.headers.origin)
        check(
          new URL(req.headers.origin).host === req.headers.host,
          "Sai nguồn yêu cầu",
        );
      let input = req.body;
      if (!input) {
        let raw = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          raw += chunk;
          check(raw.length < 4200000, "Dữ liệu quá lớn");
        }
        input = JSON.parse(raw);
      }
      if (typeof input === "string") input = JSON.parse(input);
      check(
        input &&
          typeof input === "object" &&
          !Array.isArray(input) &&
          typeof input.op === "string",
        "Yêu cầu không hợp lệ",
      );
      const { op, kind, id } = input;
      const db = await this.databaseService.getClient();
      const record = (
        await db.execute("SELECT version,data FROM orbit WHERE id=1")
      ).rows[0];
      const rev = Number(record?.version || 0);
      const state: State = record
        ? JSON.parse(String(record.data))
        : { rows: [], sessions: [], layout: {} };
      let rows = state.rows;
      const now = Date.now();
      const token = hash(
        req.headers.cookie?.match(/(?:^|; *)orbit=([^;]+)/)?.[1] || "",
      );
      state.sessions = state.sessions.filter((x) => x.end > now);
      let user = find(
        rows,
        state.sessions.find((x) => x.key === token)?.uid || "",
      );
      let cookie = "";
      const send = (data: any) => res.end(JSON.stringify(data));
      if (!record && op !== "setup") return send({ setup: true });
      if (op === "setup") {
        check(!record, "Đã cấu hình");
        const secret = process.env.ORBIT_SETUP_KEY;
        check(
          secret
            ? secret === input.secret
            : !process.env.VERCEL &&
                !databaseConfig(process.env).url &&
                /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(
                  req.headers.host || "",
                ),
          "Cần mã khởi tạo ORBIT_SETUP_KEY",
        );
        check(
          typeof input.name === "string" && input.name.trim(),
          "Nhập tên đăng nhập",
        );
        rows.push({
          kind: "account",
          id: randomUUID(),
          [title]: input.name.trim(),
          [status]: "Hoạt động",
          "Vai trò": "Quản trị",
          digest: password(input.password),
        });
      }
      if (op === "login" || op === "setup") {
        const ip = req.socket.remoteAddress || "";
        const tries = (this.failures.get(ip) || []).filter(
          (x) => now - x < 60000,
        );
        check(tries.length < 12, "Thử lại sau một phút");
        this.failures.set(ip, [...tries, now]);
        user = by(rows, "account").find((r) => r[title] === input.name.trim());
        check(
          user &&
            user[status] === "Hoạt động" &&
            typeof input.password === "string" &&
            input.password.length >= 8 &&
            timingSafeEqual(
              Buffer.from(user.digest),
              Buffer.from(password(input.password, user.digest.split(":")[0])),
            ),
          "Sai thông tin đăng nhập hoặc tài khoản đã khóa",
        );
        this.failures.delete(ip);
        cookie = randomBytes(32).toString("hex");
        state.sessions.push({
          key: hash(cookie),
          uid: user.id,
          end: now + 28800000,
        });
      }
      if (!user || user[status] !== "Hoạt động") return send({ login: true });
      const role = user["Vai trò"],
        admin = role === "Quản trị";
      const audit = (action: string, code: string) =>
        rows.push({
          id: randomUUID(),
          kind: "log",
          [title]: action,
          "Tài khoản": user![title],
          "Thời điểm": new Date().toISOString(),
          "Mã chứng từ": code,
        });
      if (op === "backup") {
        check(admin, "Không có quyền");
        const path = join(tmpdir(), randomUUID() + ".sqlite");
        const { DatabaseSync } = process.getBuiltinModule(
          "node:sqlite",
        ) as typeof import("node:sqlite");
        const copy = new DatabaseSync(path);
        try {
          copy.exec(ORBIT_TABLE);
          copy
            .prepare("INSERT INTO orbit VALUES(1,?,?)")
            .run(rev, JSON.stringify({ ...state, sessions: [] }));
        } finally {
          copy.close();
        }
        const file = await readFile(path);
        await unlink(path);
        res.setHeader("Content-Type", "application/octet-stream");
        return res.end(file);
      }
      if (op === "logout")
        state.sessions = state.sessions.filter((s) => s.key !== token);
      else if (op === "layout") {
        check(
          admin &&
            typeof input.layout?.brand === "string" &&
            Array.isArray(input.layout.hidden),
          "Cấu hình không hợp lệ",
        );
        const { cards = dashboardCards, brand, compact, hidden } = input.layout;
        check(
          Array.isArray(cards) &&
            cards.length === dashboardCards.length &&
            dashboardCards.every((x) => cards.includes(x)),
          "Bố cục không hợp lệ",
        );
        state.layout = {
          brand: brand.trim().slice(0, 48),
          compact: !!compact,
          cards,
          hidden: dashboardCards.filter((x) => hidden.includes(x)),
        };
        audit("Cấu hình giao diện", "Orbit");
      } else if (op === "planner") {
        const target = find(rows, id);
        check(
          allowed(role, "planner") &&
            target?.kind === "project" &&
            input.drawing?.kind === "project",
          "Chọn công trình",
        );
        target.drawing = input.drawing;
        audit("Lưu thiết kế", id);
      } else if (["save", "delete", "import", "issue", "adjust"].includes(op)) {
        const p = page(kind);
        check(
          allowed(role, kind) &&
            p.required.length &&
            kind !== "log" &&
            kind !== "login",
          "Không có quyền",
        );
        const old = find(rows, id);
        if (id) check(old?.kind === kind, "Không tìm thấy dữ liệu");
        if (op === "delete") {
          check(!old?.processed && !old?.source, "Phiếu đã liên kết");
          check(old && old.id !== user.id, "Không thể xóa");
          check(
            !rows.some(
              (r) =>
                Object.keys(refs).some((k) => r[k] === id) ||
                r[lines]?.some((l: Row) => l["Sản phẩm"] === id) ||
                r.source === id,
            ),
            "Đã có chứng từ liên quan",
          );
          rows.splice(rows.indexOf(old), 1);
          audit("Xóa " + p.label, id);
        } else if (op === "issue" || op === "adjust") {
          check(old && !old.processed, "Đã xử lý");
          const issue = op === "issue";
          check(
            issue
              ? kind === "reserve" && old[status] === "Đã giữ"
              : kind === "count",
            "Không thể thực hiện",
          );
          const delta = issue
            ? -old[qty]
            : old[qty] - stock(rows, old[wh], old[mat]).actual;
          check(delta !== 0, "Không có chênh lệch");
          if (issue) old[status] = "Đã giải phóng";
          const move: Row = {
            id: randomUUID(),
            kind: delta > 0 ? "in" : "out",
            [title]: (issue ? "Xuất giữ · " : "Điều chỉnh · ") + old[title],
            [qty]: Math.abs(delta),
            [wh]: old[wh],
            [mat]: old[mat],
            [date]: today(),
            [project]: old[project],
            source: old.id,
          };
          old.processed = move.id;
          rows.push(move);
          audit(move[title], move.id);
        } else {
          check(!old?.processed && !old?.source, "Phiếu đã liên kết");
          const batch = op === "import" ? input.batch : [input.data];
          check(
            op !== "import" ||
              (kind === "cut" &&
                !id &&
                Array.isArray(batch) &&
                batch.length > 0 &&
                batch.length <= 2000),
            "Tệp không hợp lệ",
          );
          for (const data of batch) {
            const r: Row = { id: old?.id || randomUUID(), kind };
            for (const f of p.fields)
              if (f !== "Mật khẩu" && data[f] != null)
                r[f] = typeof data[f] === "string" ? data[f].trim() : data[f];
            if (old?.drawing) r.drawing = old.drawing;
            validate(rows, r);
            if (kind === "account") {
              const pw = data["Mật khẩu"];
              r.digest = pw || !old ? password(pw) : old.digest;
              if (old && pw)
                state.sessions = state.sessions.filter((x) => x.uid !== old.id);
              if (old?.id === user.id)
                check(
                  r[status] === "Hoạt động" && r["Vai trò"] === "Quản trị",
                  "Không thể tự khóa hoặc hạ quyền",
                );
              if (r[status] === "Đã khóa")
                state.sessions = state.sessions.filter((x) => x.uid !== r.id);
            }
            if (old) rows[rows.indexOf(old)] = r;
            else rows.push(r);
            audit((old ? "Sửa " : "Thêm ") + p.label, r.id);
          }
        }
        validateLedger(rows);
      } else
        check(["read", "login", "setup"].includes(op), "Thao tác không hợp lệ");
      if (op !== "read") {
        if (!["login", "setup", "logout"].includes(op))
          check(input.rev === rev, "Dữ liệu đã đổi. Tải lại trước khi lưu.");
        const payload = JSON.stringify(state);
        const result = await db.execute(
          record
            ? {
                sql: "UPDATE orbit SET version=version+1,data=? WHERE id=1 AND version=?",
                args: [payload, rev],
              }
            : {
                sql: "INSERT OR IGNORE INTO orbit VALUES(1,1,?)",
                args: [payload],
              },
        );
        check(
          result.rowsAffected === 1,
          "Dữ liệu vừa thay đổi, vui lòng tải lại",
        );
      }
      if (cookie || op === "logout")
        res.setHeader(
          "Set-Cookie",
          "orbit=" +
            cookie +
            "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
            (cookie ? 28800 : 0) +
            (process.env.VERCEL || process.env.ORBIT_SECURE_COOKIE === "true"
              ? "; Secure"
              : ""),
        );
      if (
        op === "logout" ||
        !state.sessions.some(
          (x) =>
            x.key === hash(cookie) || (x.key === token && x.uid === user!.id),
        )
      )
        return send({ login: true });
      const visible = rows
        .filter((r) => allowed(role, r.kind))
        .map(({ digest, drawing, ...rest }) =>
          drawing && allowed(role, "planner") ? { ...rest, drawing } : rest,
        );
      const needed = new Set(
        pages
          .filter((p) => allowed(role, p.key))
          .flatMap((p) => p.fields.map((f) => refs[f])),
      );
      const options = rows
        .filter((r) => !allowed(role, r.kind) && needed.has(r.kind))
        .map((r) => ({
          id: r.id,
          kind: r.kind,
          [title]: r[title],
          ...(r.kind === "project" && allowed(role, "planner")
            ? { drawing: r.drawing }
            : {}),
        }));
      send({
        user: { name: user[title], role, id: user.id },
        rows: visible,
        options,
        layout: state.layout,
        rev: rev + (op === "read" ? 0 : 1),
      });
    } catch (e) {
      res.statusCode = 400;
      res.end(
        JSON.stringify({
          error:
            e instanceof Error && /^[^:]+$/.test(e.message)
              ? e.message
              : "Không xử lý được yêu cầu",
        }),
      );
    }
  }
}
