import { nanoid } from 'nanoid';
import { normalizeRotation } from './geometry';
import { buildRoomPoints, normalizeLayout } from './roomTemplates';
import type { Placement, Room, RoomLayout, Scene, Vec2 } from './types';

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

function parseLayout(v: unknown): RoomLayout | undefined {
  const o = asObj(v);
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

function parseRoom(v: unknown): Room | null {
  const o = asObj(v);
  if (!o || !isNum(o.height)) return null;
  const height = clamp(Math.round(o.height), 1500, 6000);
  const layout = parseLayout(o.layout);
  if (layout) return { layout, points: buildRoomPoints(layout), height, openings: [] }; // points luôn khớp layout
  if (!Array.isArray(o.points) || o.points.length < 3 || o.points.length > 64) return null;
  const points: Vec2[] = [];
  for (const p of o.points) {
    const q = asObj(p);
    if (!q || !inRange(q.x, -COORD_LIMIT, COORD_LIMIT) || !inRange(q.y, -COORD_LIMIT, COORD_LIMIT)) return null;
    points.push({ x: q.x, y: q.y });
  }
  return { points, height, openings: [] };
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
    rotation: normalizeRotation(Math.round(o.rotation / 90) * 90),
    width: o.width,
    depth: o.depth,
    height: o.height,
    elevation: o.elevation,
    materials,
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
