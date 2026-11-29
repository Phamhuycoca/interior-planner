import {
  bboxOf, convexOverlap, cosSin, orientedQuad, pointInPolygon, segmentIntersectsConvex, segmentIntersectsRect,
  signedArea, type Guide, type Rect,
} from './polygon';
import { partitionQuad } from './roomShape';
import type { Partition, Placement, Room, Vec2 } from './types';

export { pointInPolygon };
export type { Guide, Rect };

/**
 * Hàm thuần (không dính React/Konva): dùng chung cho 2D, 3D và test.
 * Đơn vị mm. Chỉ hỗ trợ xoay bội 90°, tường song song trục (phòng chữ nhật, chữ L, chữ U...).
 */

export interface SnapOptions {
  grid: number;
  threshold: number;
  alignWalls?: boolean; // tự xoay song song và sát tường (kể cả tường xiên); mặc định bật
}
export interface SnapResult {
  x: number;
  y: number;
  rotation: number; // có thể khác góc ban đầu khi tự căn theo tường
  guides: Guide[];
}

type Sized = Pick<Placement, 'width' | 'depth' | 'rotation'>;
type Positioned = Sized & Pick<Placement, 'x' | 'y'>;

export const normalizeRotation = (deg: number) => ((deg % 360) + 360) % 360;

/**
 * Kích thước hình chữ nhật bao ngoài (theo trục) của module sau khi xoay. Bội của 90° cho kết quả chính xác
 * (hoán đổi dài/rộng); góc bất kỳ thì là hộp bao của hình chữ nhật xoay.
 */
export function footprint(p: Sized): { w: number; d: number } {
  const { cos, sin } = cosSin(p.rotation);
  const c = Math.abs(cos);
  const s = Math.abs(sin);
  return { w: p.width * c + p.depth * s, d: p.width * s + p.depth * c };
}

/** Bốn góc thật của module (đã xoay). `shrink` thu nhỏ mỗi cạnh vào trong một đoạn (dùng làm dung sai). */
export function quadOf(p: Positioned, shrink = 0): Vec2[] {
  return orientedQuad(p.x, p.y, Math.max(1, p.width - 2 * shrink), Math.max(1, p.depth - 2 * shrink), p.rotation);
}

/** Hộp bao theo trục của module đã xoay. */
export function rectOf(p: Positioned): Rect {
  const { w, d } = footprint(p);
  return { minX: p.x - w / 2, maxX: p.x + w / 2, minY: p.y - d / 2, maxY: p.y + d / 2 };
}

/** Góc có phải bội của 90° không (module vuông vức với trục). */
export const isRightAngle = (deg: number) => {
  const r = ((deg % 90) + 90) % 90;
  return r < 1e-6 || 90 - r < 1e-6;
};
/** Chênh lệch giữa hai góc, trong [0, 180]. */
export const angleDiff = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

export function roomBounds(room: Room): Rect {
  const xs = room.points.map((p) => p.x);
  const ys = room.points.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/**
 * Hình chữ nhật nằm trọn trong phòng (cho phép chạm tường). Đúng với đa giác bất kỳ:
 * bốn góc phải trong phòng và không cạnh tường nào cắt qua phần trong của hình chữ nhật.
 */
export function rectInsideRoom(r: Rect, room: Room, eps = 1): boolean {
  const inner: Rect = { minX: r.minX + eps, minY: r.minY + eps, maxX: r.maxX - eps, maxY: r.maxY - eps };
  const pts = room.points;
  const corners: Vec2[] = [
    { x: inner.minX, y: inner.minY },
    { x: inner.maxX, y: inner.minY },
    { x: inner.maxX, y: inner.maxY },
    { x: inner.minX, y: inner.maxY },
  ];
  if (!corners.every((c) => pointInPolygon(c, pts))) return false;
  for (let i = 0; i < pts.length; i++) {
    if (segmentIntersectsRect(pts[i], pts[(i + 1) % pts.length], inner)) return false;
  }
  return true;
}

const rectsOverlap = (a: Rect, b: Rect, eps = 1) =>
  a.minX < b.maxX - eps && a.maxX > b.minX + eps && a.minY < b.maxY - eps && a.maxY > b.minY + eps;

const verticalOverlap = (a: Placement, b: Placement) =>
  a.elevation < b.elevation + b.height && b.elevation < a.elevation + a.height;

/** Va chạm theo mặt bằng (hình chữ nhật xoay, SAT) và theo độ cao (tủ treo trên tủ dưới không va chạm). */
export function collides(p: Placement, others: Placement[]): boolean {
  const box = rectOf(p);
  const quad = quadOf(p);
  return others.some(
    (o) =>
      o.id !== p.id &&
      verticalOverlap(p, o) &&
      rectsOverlap(box, rectOf(o)) && // lọc nhanh bằng hộp bao trước
      convexOverlap(quad, quadOf(o)),
  );
}

/**
 * Module (đã xoay) nằm trọn trong phòng, cho phép chạm tường. Đúng với đa giác bất kỳ:
 * bốn góc trong phòng và không cạnh tường nào chạm vào phần trong của module.
 */
export function quadInsideRoom(p: Positioned, room: Room, eps = 1): boolean {
  const q = quadOf(p, eps);
  const pts = room.points;
  if (!q.every((c) => pointInPolygon(c, pts))) return false;
  const bb = bboxOf(q);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (Math.max(a.x, b.x) < bb.minX || Math.min(a.x, b.x) > bb.maxX) continue;
    if (Math.max(a.y, b.y) < bb.minY || Math.min(a.y, b.y) > bb.maxY) continue;
    if (segmentIntersectsConvex(a, b, q)) return false;
  }
  return true;
}

/** Nội thất chạm vách ngăn (vách thấp hơn chân nội thất treo tường thì không chạm). */
export function hitsPartition(p: Placement, partitions: Partition[] | undefined, roomHeight: number): boolean {
  if (!partitions?.length) return false;
  const quad = quadOf(p);
  return partitions.some((w) => p.elevation < (w.height ?? roomHeight) && convexOverlap(quad, partitionQuad(w)));
}

export function isPlacementValid(p: Placement, room: Room, items: Placement[]): boolean {
  return quadInsideRoom(p, room) && !collides(p, items) && !hitsPartition(p, room.partitions, room.height);
}

// ---------- Snap ----------

interface Line {
  value: number;
  lo: number;
  hi: number; // khoảng trải dài trên trục còn lại
}

function wallLines(room: Room) {
  const v: Line[] = [];
  const h: Line[] = [];
  const pts = room.points;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (a.x === b.x) v.push({ value: a.x, lo: Math.min(a.y, b.y), hi: Math.max(a.y, b.y) });
    else if (a.y === b.y) h.push({ value: a.y, lo: Math.min(a.x, b.x), hi: Math.max(a.x, b.x) });
  }
  for (const w of room.partitions ?? []) {
    const half = w.thickness / 2;
    if (w.a.x === w.b.x) {
      const lo = Math.min(w.a.y, w.b.y);
      const hi = Math.max(w.a.y, w.b.y);
      v.push({ value: w.a.x - half, lo, hi }, { value: w.a.x + half, lo, hi });
    } else if (w.a.y === w.b.y) {
      const lo = Math.min(w.a.x, w.b.x);
      const hi = Math.max(w.a.x, w.b.x);
      h.push({ value: w.a.y - half, lo, hi }, { value: w.a.y + half, lo, hi });
    }
  }
  return { v, h };
}

function itemLines(others: Placement[]) {
  const v: Line[] = [];
  const h: Line[] = [];
  for (const o of others) {
    if (!isRightAngle(o.rotation)) continue; // module xoay chéo không có cạnh song song trục để hút vào
    const r = rectOf(o);
    for (const x of [r.minX, (r.minX + r.maxX) / 2, r.maxX]) v.push({ value: x, lo: r.minY, hi: r.maxY });
    for (const y of [r.minY, (r.minY + r.maxY) / 2, r.maxY]) h.push({ value: y, lo: r.minX, hi: r.maxX });
  }
  return { v, h };
}

function nearest(
  lines: Line[],
  offsets: number[],
  center: number,
  spanLo: number,
  spanHi: number,
  threshold: number,
): { delta: number; value: number } | null {
  let best: { delta: number; value: number } | null = null;
  for (const l of lines) {
    if (l.hi < spanLo - threshold || l.lo > spanHi + threshold) continue;
    for (const off of offsets) {
      const delta = l.value - (center + off);
      if (Math.abs(delta) <= threshold && (best === null || Math.abs(delta) < Math.abs(best.delta))) {
        best = { delta, value: l.value };
      }
    }
  }
  return best;
}

function snapAxis(
  center: number,
  half: number,
  spanLo: number,
  spanHi: number,
  walls: Line[],
  items: Line[],
  { grid, threshold }: SnapOptions,
): { pos: number; guide: number | null } {
  const w = nearest(walls, [-half, half], center, spanLo, spanHi, threshold);
  const i = nearest(items, [-half, 0, half], center, spanLo, spanHi, threshold);
  const best = w && i ? (Math.abs(i.delta) < Math.abs(w.delta) ? i : w) : (w ?? i);
  if (best) return { pos: center + best.delta, guide: best.value };
  if (grid > 0) return { pos: Math.round((center - half) / grid) * grid + half, guide: null };
  return { pos: center, guide: null };
}

// ---------- căn theo tường (kể cả tường xiên) ----------

export interface WallSeg {
  a: Vec2;
  b: Vec2;
  dir: Vec2; // vector đơn vị a -> b
  n: Vec2; // pháp tuyến đơn vị hướng về phía còn trống (nơi đặt được nội thất)
  len: number;
}
const MIN_ALIGN_LEN = 200; // đoạn tường ngắn hơn (vd. mắt cung bo góc nhỏ) không dùng để căn

/** Các đoạn tường có thể áp sát: cạnh phòng (mặt trong) và bốn mặt của mỗi vách ngăn (mặt ngoài). */
export function wallSegments(room: Room): WallSeg[] {
  const segs: WallSeg[] = [];
  const add = (a: Vec2, b: Vec2, freeOnRight: boolean) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1) return;
    const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    // y hướng xuống: bên phải của hướng (dx, dy) là (-dy, dx)
    const n = freeOnRight ? { x: -dir.y, y: dir.x } : { x: dir.y, y: -dir.x };
    segs.push({ a, b, dir, n, len });
  };
  const pts = room.points;
  const roomCW = signedArea(pts) >= 0; // đi theo chiều kim đồng hồ: phòng nằm bên phải mỗi cạnh
  for (let i = 0; i < pts.length; i++) add(pts[i], pts[(i + 1) % pts.length], roomCW);
  for (const w of room.partitions ?? []) {
    const q = partitionQuad(w);
    const cw = signedArea(q) >= 0; // vách: chỗ trống nằm phía ngoài hình chữ nhật của vách
    for (let i = 0; i < 4; i++) add(q[i], q[(i + 1) % 4], !cw);
  }
  return segs;
}

const isAxisAligned = (w: WallSeg) => Math.abs(w.dir.x) < 1e-9 || Math.abs(w.dir.y) < 1e-9;
const round2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Tìm tường gần nhất mà một cạnh của module có thể áp sát: trả về góc xoay song song với tường (gần góc hiện tại nhất,
 * trong bốn hướng cách nhau 90°) và vị trí để cạnh đó nằm sát tường. `threshold` là khoảng cách tối đa tới tường.
 */
export function alignToWall(
  p: Placement,
  room: Room,
  threshold: number,
): { x: number; y: number; rotation: number; wall: WallSeg } | null {
  let best: { x: number; y: number; rotation: number; wall: WallSeg; cost: number } | null = null;
  for (const w of wallSegments(room)) {
    if (w.len < MIN_ALIGN_LEN) continue;
    // Bốn hướng song song với tường. Hướng gốc: lưng module sát tường (mặt trước +y cục bộ quay ra chỗ trống n).
    const back = normalizeRotation((Math.atan2(-w.n.x, w.n.y) * 180) / Math.PI);
    const longSide = Math.max(p.width, p.depth) || 1;
    let cand = back;
    let diff = Infinity;
    let orient = Infinity; // chi phí hướng (độ): chênh lệch góc so với hiện tại + độ "kém tự nhiên" của hướng
    for (let k = 0; k < 4; k++) {
      const c = normalizeRotation(back + 90 * k);
      // k=0: lưng sát tường; k=2: mặt trước sát tường (tránh nếu có thể); k=1,3: cạnh bên sát tường (ưu tiên cạnh dài)
      const flushLen = k % 2 === 0 ? p.width : p.depth;
      const bias = (k === 0 ? 0 : k === 2 ? 60 : 10) + 15 * (1 - flushLen / longSide);
      const dd = angleDiff(c, p.rotation);
      if (dd + bias < orient) {
        orient = dd + bias;
        diff = dd;
        cand = c;
      }
    }
    let dmin = Infinity;
    let tmin = Infinity;
    let tmax = -Infinity;
    for (const v of quadOf({ ...p, rotation: cand })) {
      dmin = Math.min(dmin, (v.x - w.a.x) * w.n.x + (v.y - w.a.y) * w.n.y);
      const t = (v.x - w.a.x) * w.dir.x + (v.y - w.a.y) * w.dir.y;
      tmin = Math.min(tmin, t);
      tmax = Math.max(tmax, t);
    }
    if (Math.abs(dmin) > threshold) continue; // quá xa (hoặc nằm sau tường)
    if (tmax <= 0 || tmin >= w.len) continue; // không nằm dọc theo đoạn tường này
    const cost = Math.abs(dmin) + orient * 0.01;
    if (!best || cost < best.cost) {
      best = { x: p.x - w.n.x * dmin, y: p.y - w.n.y * dmin, rotation: round2(cand), wall: w, cost };
    }
  }
  return best && { x: best.x, y: best.y, rotation: best.rotation, wall: best.wall };
}

/** Các góc "gốc" (0–90°) của tường quanh một điểm, để hút góc xoay khi kéo tay nắm xoay. */
export function wallAngleBases(room: Room, near: Vec2, radius: number): number[] {
  const out = new Set<number>();
  for (const w of wallSegments(room)) {
    if (w.len < MIN_ALIGN_LEN) continue;
    const dx = near.x - w.a.x;
    const dy = near.y - w.a.y;
    const t = Math.max(0, Math.min(w.len, dx * w.dir.x + dy * w.dir.y));
    if (Math.hypot(dx - w.dir.x * t, dy - w.dir.y * t) > radius) continue;
    const phi = (Math.atan2(w.dir.y, w.dir.x) * 180) / Math.PI;
    out.add(Math.round((((phi % 90) + 90) % 90) * 10) / 10);
  }
  return [...out];
}

/** Hút góc xoay về bội của `step` độ hoặc góc song song tường, nếu lệch không quá `tol` độ. */
export function snapAngle(raw: number, wallBases: number[], step = 15, tol = 3): number {
  const norm = normalizeRotation(raw);
  let best: number | null = null;
  let bestD = tol;
  const consider = (a: number) => {
    const d = angleDiff(a, norm);
    if (d < bestD) {
      bestD = d;
      best = normalizeRotation(a);
    }
  };
  for (let k = 0; k < 360 / step; k++) consider(k * step);
  for (const b of wallBases) for (let k = 0; k < 4; k++) consider(b + 90 * k);
  return best ?? normalizeRotation(Math.round(norm * 10) / 10);
}

/**
 * Hút khi kéo: (1) nếu bật căn tường và một cạnh module ở gần tường thì xoay song song và áp sát tường;
 * (2) module vuông vức với trục thì hút vào tường/cạnh module khác/lưới; (3) module xoay chéo giữa phòng thì để tự do.
 */
export function computeSnap(p: Placement, room: Room, others: Placement[], opts: SnapOptions): SnapResult {
  if (opts.alignWalls !== false) {
    const al = alignToWall(p, room, opts.threshold);
    if (al && (angleDiff(al.rotation, p.rotation) > 1e-4 || !isAxisAligned(al.wall))) {
      return { x: al.x, y: al.y, rotation: al.rotation, guides: [] };
    }
  }
  if (!isRightAngle(p.rotation)) return { x: p.x, y: p.y, rotation: p.rotation, guides: [] };

  const { w, d } = footprint(p);
  const hw = w / 2;
  const hd = d / 2;
  const walls = wallLines(room);
  const items = itemLines(others.filter((o) => o.id !== p.id));
  const sx = snapAxis(p.x, hw, p.y - hd, p.y + hd, walls.v, items.v, opts);
  const sy = snapAxis(p.y, hd, sx.pos - hw, sx.pos + hw, walls.h, items.h, opts);
  const guides: Guide[] = [];
  if (sx.guide !== null) guides.push({ axis: 'x', value: sx.guide });
  if (sy.guide !== null) guides.push({ axis: 'y', value: sy.guide });
  return { x: sx.pos, y: sy.pos, rotation: p.rotation, guides };
}

/** Vị trí hợp lệ gần `p` nhất (quét lưới `step` mm); null nếu hết chỗ. */
export function findFreeSpot(p: Placement, room: Room, items: Placement[], step = 100): Vec2 | null {
  if (isPlacementValid(p, room, items)) return { x: p.x, y: p.y };
  const { w, d } = footprint(p);
  const b = roomBounds(room);
  // phòng rất lớn: tăng bước quét để không phải thử hàng chục nghìn vị trí
  step = Math.max(step, Math.ceil(Math.max(b.maxX - b.minX, b.maxY - b.minY) / 150 / 50) * 50);
  let best: Vec2 | null = null;
  let bestDist = Infinity;
  for (let x = b.minX + w / 2; x <= b.maxX - w / 2 + 1e-6; x += step) {
    for (let y = b.minY + d / 2; y <= b.maxY - d / 2 + 1e-6; y += step) {
      const dist = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (dist >= bestDist) continue;
      if (isPlacementValid({ ...p, x, y }, room, items)) {
        best = { x, y };
        bestDist = dist;
      }
    }
  }
  return best;
}
