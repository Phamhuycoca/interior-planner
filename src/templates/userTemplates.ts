import { nanoid } from 'nanoid';
import { normalizeRotation } from '../scene/geometry/geometry';
import { isHexColor, normalizeHex } from '../scene/paint/palette';
import { sanitizePaint, sanitizeRoomPaint } from '../scene/paint/paint';
import { buildRoomPoints, normalizeLayout } from './roomTemplates';
import { MAX_PARTITIONS, MAX_VERTICES, validateOutline, validatePartition } from '../scene/geometry/roomShape';
import type { OutlineVertex, Partition, Placement, Room, RoomLayout, Scene, Vec2 } from '../scene/types';

/** Mẫu do người dùng tự lưu: phòng + (tùy chọn) nội thất đã bày. */
export interface UserTemplate {
  id: string;
  name: string;
  createdAt: number;
  room: Room;
  items: Placement[]; // rỗng = mẫu chỉ có phòng
}

export const MAX_TEMPLATES = 50;
export const MAX_ITEMS = 500;
export const MAX_NAME = 60;
const COORD_LIMIT = 100_000; // mm

export const cleanName = (s: string) => s.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function makeTemplate(name: string, scene: Scene, includeItems: boolean): UserTemplate {
  return {
    id: nanoid(8),
    name: cleanName(name),
    createdAt: Date.now(),
    room: clone(scene.room),
    items: includeItems ? clone(scene.items) : [],
  };
}

// ---------- kiểm tra dữ liệu (localStorage và file nhập đều là dữ liệu không đáng tin) ----------

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : null);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const inRange = (v: unknown, lo: number, hi: number): v is number => isNum(v) && v >= lo && v <= hi;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function parsePolyVertices(v: unknown): OutlineVertex[] | null {
  if (!Array.isArray(v) || v.length < 3 || v.length > MAX_VERTICES) return null;
  const out: OutlineVertex[] = [];
  for (const raw of v) {
    const o = asObj(raw);
    if (!o || !inRange(o.x, -COORD_LIMIT, COORD_LIMIT) || !inRange(o.y, -COORD_LIMIT, COORD_LIMIT)) return null;
    out.push(isNum(o.radius) && o.radius > 0 ? { x: o.x, y: o.y, radius: o.radius } : { x: o.x, y: o.y });
  }
  return out;
}

function parseLayout(v: unknown): RoomLayout | undefined {
  const o = asObj(v);
  if (o?.kind === 'poly') {
    const vertices = parsePolyVertices(o.vertices);
    if (!vertices) return undefined;
    const layout = normalizeLayout({ kind: 'poly', vertices });
    return layout.kind === 'poly' && validateOutline(layout.vertices) === null ? layout : undefined;
  }
  if (!o || !isNum(o.width) || !isNum(o.depth)) return undefined;
  const { width, depth } = o;
  if (o.kind === 'rect') return normalizeLayout({ kind: 'rect', width, depth });
  if (!isNum(o.notchWidth) || !isNum(o.notchDepth)) return undefined;
  const { notchWidth, notchDepth } = o;
  if (o.kind === 'L' && (o.corner === 'tl' || o.corner === 'tr' || o.corner === 'bl' || o.corner === 'br')) {
    return normalizeLayout({ kind: 'L', width, depth, notchWidth, notchDepth, corner: o.corner });
  }
  if (o.kind === 'U' && (o.opening === 'top' || o.opening === 'bottom')) {
    return normalizeLayout({ kind: 'U', width, depth, notchWidth, notchDepth, opening: o.opening });
  }
  return undefined;
}

function parsePartitions(v: unknown, points: Vec2[]): Partition[] {
  if (!Array.isArray(v)) return [];
  const out: Partition[] = [];
  for (const raw of v.slice(0, MAX_PARTITIONS)) {
    const o = asObj(raw);
    const a = asObj(o?.a);
    const b = asObj(o?.b);
    if (!o || !a || !b || typeof o.id !== 'string') continue;
    if (!isNum(a.x) || !isNum(a.y) || !isNum(b.x) || !isNum(b.y) || !isNum(o.thickness)) continue;
    const p: Partition = {
      id: o.id,
      a: { x: Math.round(a.x), y: Math.round(a.y) },
      b: { x: Math.round(b.x), y: Math.round(b.y) },
      thickness: Math.round(o.thickness),
      ...(isNum(o.height) ? { height: Math.round(o.height) } : {}),
      ...(isHexColor(o.color) ? { color: normalizeHex(o.color) } : {}),
    };
    if (validatePartition(p, { points }) === null) out.push(p); // vách sai (ngoài phòng, quá mỏng...) bị bỏ
  }
  return out;
}

function parseRoom(v: unknown): Room | null {
  const o = asObj(v);
  if (!o || !isNum(o.height)) return null;
  const height = clamp(Math.round(o.height), 1500, 6000);
  const layout = parseLayout(o.layout);
  if (layout) {
    const points = buildRoomPoints(layout); // points luôn khớp layout
    const partitions = parsePartitions(o.partitions, points);
    const paint = sanitizeRoomPaint(o.paint, points.length);
    return { layout, points, height, openings: [], ...(partitions.length ? { partitions } : {}), ...(paint ? { paint } : {}) };
  }
  if (!Array.isArray(o.points) || o.points.length < 3 || o.points.length > 64) return null;
  const points: Vec2[] = [];
  for (const p of o.points) {
    const q = asObj(p);
    if (!q || !inRange(q.x, -COORD_LIMIT, COORD_LIMIT) || !inRange(q.y, -COORD_LIMIT, COORD_LIMIT)) return null;
    points.push({ x: q.x, y: q.y });
  }
  const partitions = parsePartitions(o.partitions, points);
  const paint = sanitizeRoomPaint(o.paint, points.length);
  return { points, height, openings: [], ...(partitions.length ? { partitions } : {}), ...(paint ? { paint } : {}) };
}

function parseItem(v: unknown): Placement | null {
  const o = asObj(v);
  if (!o || typeof o.id !== 'string' || typeof o.moduleId !== 'string') return null;
  if (!inRange(o.x, -COORD_LIMIT, COORD_LIMIT) || !inRange(o.y, -COORD_LIMIT, COORD_LIMIT)) return null;
  if (!inRange(o.width, 1, 20000) || !inRange(o.depth, 1, 20000) || !inRange(o.height, 1, 20000)) return null;
  if (!inRange(o.elevation, 0, 10000) || !isNum(o.rotation)) return null;
  const materials: Record<string, string> = {};
  const m = asObj(o.materials);
  if (m) for (const [k, val] of Object.entries(m)) if (typeof val === 'string') materials[k] = val;
  return {
    id: o.id,
    moduleId: o.moduleId,
    x: o.x,
    y: o.y,
    rotation: Math.round(normalizeRotation(o.rotation) * 100) / 100, // góc bất kỳ, 2 chữ số thập phân
    width: o.width,
    depth: o.depth,
    height: o.height,
    elevation: o.elevation,
    materials,
    ...(o.kind === 'opening' || o.kind === 'person' ? { kind: o.kind } : {}),
    ...(o.kind === 'opening' && (o.swing === 'single' || o.swing === 'double') ? { swing: o.swing } : {}),
    ...(o.kind === 'opening' && (o.hinge === 'left' || o.hinge === 'right') ? { hinge: o.hinge } : {}),
    ...(o.kind === 'opening' && o.flip === true ? { flip: true } : {}),
    ...(isHexColor(o.color) ? { color: normalizeHex(o.color) } : {}),
    ...(sanitizePaint(o.paint) ? { paint: sanitizePaint(o.paint) } : {}),
  };
}

function parseTemplate(v: unknown): UserTemplate | null {
  const o = asObj(v);
  if (!o || typeof o.name !== 'string') return null;
  const name = cleanName(o.name);
  const room = parseRoom(o.room);
  if (!name || !room) return null;
  const rawItems = Array.isArray(o.items) ? o.items.slice(0, MAX_ITEMS) : [];
  const items = rawItems.map(parseItem).filter((i): i is Placement => i !== null);
  return {
    id: typeof o.id === 'string' && o.id ? o.id : nanoid(8),
    name,
    createdAt: isNum(o.createdAt) ? o.createdAt : Date.now(),
    room,
    items,
  };
}

/**
 * Đọc một scene (phòng + nội thất) từ dữ liệu không đáng tin (file dự án, bản nháp trong trình duyệt).
 * Phòng sai thì trả null; module sai bị bỏ; id trùng chỉ giữ cái đầu; tối đa MAX_ITEMS module.
 */
export function parseScene(v: unknown): Scene | null {
  const o = asObj(v);
  if (!o) return null;
  const room = parseRoom(o.room);
  if (!room) return null;
  const seen = new Set<string>();
  const items: Placement[] = [];
  for (const raw of Array.isArray(o.items) ? o.items.slice(0, MAX_ITEMS) : []) {
    const it = parseItem(raw);
    if (it && !seen.has(it.id)) {
      seen.add(it.id);
      items.push(it);
    }
  }
  return { version: 1, room, items };
}

/** Nhận mảng, hoặc object { templates: [...] } (định dạng xuất file). Mục sai bị bỏ, không làm hỏng cả danh sách. */
export function parseTemplates(raw: unknown): UserTemplate[] {
  const list = Array.isArray(raw) ? raw : asObj(raw)?.templates;
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, MAX_TEMPLATES)
    .map(parseTemplate)
    .filter((t): t is UserTemplate => t !== null);
}

export function serializeTemplates(list: UserTemplate[]): string {
  return JSON.stringify({ app: 'interior-planner', version: 1, templates: list }, null, 2);
}
