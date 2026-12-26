import {
  bboxOf, convexOverlap, cosSin, orientedQuad, pointInPolygon, segmentIntersectsConvex, segmentIntersectsRect,
  signedArea, type Guide, type Rect,
} from './polygon';
import { partitionQuad } from './roomShape';
import type { Partition, Placement, Room, Vec2 } from '../types';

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
  if (p.kind) return false; // người và cửa không "va chạm" với nội thất (người có thể ngồi lên ghế; cửa nằm trong tường)
  const box = rectOf(p);
  const quad = quadOf(p);
  return others.some(
    (o) =>
      o.id !== p.id &&
      !o.kind &&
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
  if (p.kind === 'opening') return isOpeningValid(p, room, items);
  if (!quadInsideRoom(p, room) || hitsPartition(p, room.partitions, room.height)) return false;
  if (p.kind === 'person') return true; // người chỉ cần đứng trong phòng, không chạm vách
  return !collides(p, items) && !hitsDoorSwing(p, items);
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
  if (p.kind === 'opening') {
    // cửa chỉ nằm trên tường: hút vào đoạn tường gần nhất (tầm hút rộng hơn module thường)
    const s = snapOpening(p, room, Math.max(opts.threshold * 4, 400));
    return s ? { ...s, guides: [] } : { x: p.x, y: p.y, rotation: p.rotation, guides: [] };
  }
  if (p.kind === 'person') return { x: p.x, y: p.y, rotation: p.rotation, guides: [] };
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
export type Spot = Vec2 & { rotation?: number };

export function findFreeSpot(p: Placement, room: Room, items: Placement[], step = 100): Spot | null {
  if (p.kind === 'opening') return findOpeningSpot(p, room, items);
  if (isPlacementValid(p, room, items)) return { x: p.x, y: p.y };
  const { w, d } = footprint(p);
  const b = roomBounds(room);
  // phòng rất lớn: tăng bước quét để không phải thử hàng chục nghìn vị trí
  step = Math.max(step, Math.ceil(Math.max(b.maxX - b.minX, b.maxY - b.minY) / 150 / 50) * 50);
  let best: Spot | null = null;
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


// ---------- cửa đi / cửa sổ ----------
const MIN_OPENING_WALL = 300;

/** Đoạn tường có thể gắn cửa: cạnh phòng (đường tường) và đường tim của vách ngăn. */
export interface HostWall {
  id: string; // 'e<chỉ số cạnh>' hoặc 'p<id vách>'
  a: Vec2;
  b: Vec2;
  dir: Vec2;
  n: Vec2; // pháp tuyến đơn vị: cạnh phòng hướng vào trong; vách hướng sang một bên bất kỳ
  len: number;
  twoSided: boolean; // vách: cửa có thể quay mặt sang cả hai bên
}

export function openingWalls(room: Room): HostWall[] {
  const out: HostWall[] = [];
  const pts = room.points;
  const cw = signedArea(pts) >= 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < MIN_OPENING_WALL) continue; // mắt cung bo góc quá ngắn để gắn cửa
    const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    out.push({ id: `e${i}`, a, b, dir, n: cw ? { x: -dir.y, y: dir.x } : { x: dir.y, y: -dir.x }, len, twoSided: false });
  }
  for (const w of room.partitions ?? []) {
    const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    if (len < MIN_OPENING_WALL) continue;
    const dir = { x: (w.b.x - w.a.x) / len, y: (w.b.y - w.a.y) / len };
    out.push({ id: `p${w.id}`, a: w.a, b: w.b, dir, n: { x: -dir.y, y: dir.x }, len, twoSided: true });
  }
  return out;
}

/** Hướng mặt trước (+y cục bộ) của module có góc xoay `deg`. */
export const frontOf = (deg: number): Vec2 => {
  const { cos, sin } = cosSin(deg);
  return { x: -sin, y: cos };
};
/** Góc xoay để mặt trước hướng theo vector đơn vị f. */
export const rotationForFront = (f: Vec2) => round2(normalizeRotation((Math.atan2(-f.x, f.y) * 180) / Math.PI));

/** Đoạn tường mà cửa đang nằm trên (tâm trên đường tường, mặt trước vuông góc với tường). */
export function hostOf(
  p: Pick<Placement, 'x' | 'y' | 'rotation'>,
  room: Room,
  tol = 1.5,
): { wall: HostWall; t: number } | null {
  const f = frontOf(p.rotation);
  const cosTol = Math.cos((0.5 * Math.PI) / 180);
  for (const w of openingWalls(room)) {
    const dx = p.x - w.a.x;
    const dy = p.y - w.a.y;
    const t = dx * w.dir.x + dy * w.dir.y;
    const perp = dx * w.n.x + dy * w.n.y;
    if (Math.abs(perp) > tol || t < -tol || t > w.len + tol) continue;
    if (Math.abs(f.x * w.n.x + f.y * w.n.y) < cosTol) continue;
    return { wall: w, t };
  }
  return null;
}

/** Vùng cánh cửa quét khi mở (các hình quạt lồi, hệ tọa độ thế giới). Rỗng nếu cửa không có cánh mở. */
export function swingPolys(p: Placement): Vec2[][] {
  if (!p.swing) return [];
  const { cos, sin } = cosSin(p.rotation);
  const world = (lx: number, ly: number): Vec2 => ({ x: p.x + lx * cos - ly * sin, y: p.y + lx * sin + ly * cos });
  // quạt tâm bản lề (hx, 0), bán kính r: từ cánh mở vuông góc (hx, r) tới cánh đóng (hx + dir·r, 0)
  const sector = (hx: number, r: number, dir: 1 | -1): Vec2[] => {
    const pts = [world(hx, 0)];
    for (let k = 0; k <= 8; k++) {
      const phi = (Math.PI / 2) * (k / 8);
      pts.push(world(hx + dir * r * Math.sin(phi), r * Math.cos(phi)));
    }
    return pts;
  };
  const w = p.width;
  if (p.swing === 'double') return [sector(-w / 2, w / 2, 1), sector(w / 2, w / 2, -1)];
  const rightHinge = p.hinge === 'right';
  return [rightHinge ? sector(w / 2, w, -1) : sector(-w / 2, w, 1)];
}

/** Nội thất chắn vùng quét của một cánh cửa nào đó (chân đồ cao hơn đỉnh cửa thì không chắn). */
export function hitsDoorSwing(p: Placement, items: Placement[]): boolean {
  if (p.kind) return false;
  const quad = quadOf(p);
  return items.some(
    (o) =>
      o.kind === 'opening' &&
      !!o.swing &&
      p.elevation < o.elevation + o.height &&
      swingPolys(o).some((poly) => convexOverlap(quad, poly)),
  );
}

const intervalOverlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

export function isOpeningValid(p: Placement, room: Room, items: Placement[]): boolean {
  if (!(p.elevation >= 0) || p.elevation + p.height > room.height + 1e-6) return false;
  const host = hostOf(p, room);
  if (!host) return false;
  const half = p.width / 2;
  if (host.t - half < -1 || host.t + half > host.wall.len + 1) return false; // phải nằm trọn trong một đoạn tường
  for (const o of items) {
    if (o.id === p.id || o.kind !== 'opening') continue;
    const h2 = hostOf(o, room);
    if (h2 && h2.wall.id === host.wall.id && intervalOverlap(host.t - half, host.t + half, h2.t - o.width / 2, h2.t + o.width / 2) > 1) {
      return false; // hai cửa không chồng lên nhau
    }
  }
  const polys = swingPolys(p);
  if (polys.length) {
    // không đặt cửa vào chỗ đã có đồ chắn lối mở cánh
    for (const o of items) {
      if (o.id === p.id || o.kind || p.elevation + p.height <= o.elevation) continue;
      const q = quadOf(o);
      if (polys.some((poly) => convexOverlap(q, poly))) return false;
    }
  }
  return true;
}

/** Hút cửa vào đoạn tường gần nhất trong tầm `reach` (mm): đặt tâm lên đường tường, xoay mặt trước vào trong. */
export function snapOpening(p: Placement, room: Room, reach: number): { x: number; y: number; rotation: number } | null {
  let best: { x: number; y: number; rotation: number; dist: number } | null = null;
  const half = p.width / 2;
  for (const w of openingWalls(room)) {
    if (w.len < p.width) continue;
    const dx = p.x - w.a.x;
    const dy = p.y - w.a.y;
    const t = dx * w.dir.x + dy * w.dir.y;
    const perp = dx * w.n.x + dy * w.n.y;
    const dist = Math.hypot(perp, Math.max(0, -t, t - w.len));
    if (dist > reach) continue;
    const tt = Math.min(w.len - half, Math.max(half, Math.round(t / 10) * 10));
    const side = (w.twoSided ? (perp >= 0 ? 1 : -1) : 1) * (p.flip ? -1 : 1);
    const f = { x: w.n.x * side, y: w.n.y * side };
    if (!best || dist < best.dist) {
      best = { x: w.a.x + w.dir.x * tt, y: w.a.y + w.dir.y * tt, rotation: rotationForFront(f), dist };
    }
  }
  return best && { x: best.x, y: best.y, rotation: best.rotation };
}

/** Vị trí hợp lệ gần nhất trên một bức tường: bắt đầu từ chỗ hút gần `p`, rồi trượt dọc tường, rồi sang tường khác. */
export function findOpeningSpot(p: Placement, room: Room, items: Placement[], step = 100): Spot | null {
  const half = p.width / 2;
  const walls = openingWalls(room).filter((w) => w.len >= p.width);
  if (!walls.length) return null;
  const rank = (w: HostWall) => {
    const dx = p.x - w.a.x;
    const dy = p.y - w.a.y;
    const t = dx * w.dir.x + dy * w.dir.y;
    return Math.hypot(dx * w.n.x + dy * w.n.y, Math.max(0, -t, t - w.len));
  };
  const ordered = [...walls].sort((a, b) => rank(a) - rank(b)); // tường gần nhất trước
  for (const w of ordered) {
    const dx = p.x - w.a.x;
    const dy = p.y - w.a.y;
    const t0 = Math.min(w.len - half, Math.max(half, dx * w.dir.x + dy * w.dir.y));
    const perp = dx * w.n.x + dy * w.n.y;
    const sides: (1 | -1)[] = w.twoSided ? (perp >= 0 ? [1, -1] : [-1, 1]) : [1];
    for (let off = 0; off <= w.len; off += step) {
      for (const dt of off === 0 ? [0] : [off, -off]) {
        const t = t0 + dt;
        if (t < half - 1e-6 || t > w.len - half + 1e-6) continue;
        for (const sd of sides) {
          const f = { x: w.n.x * sd * (p.flip ? -1 : 1), y: w.n.y * sd * (p.flip ? -1 : 1) };
          const cand = { x: w.a.x + w.dir.x * t, y: w.a.y + w.dir.y * t, rotation: rotationForFront(f) };
          if (isOpeningValid({ ...p, ...cand }, room, items)) return cand;
        }
      }
    }
  }
  return null;
}
