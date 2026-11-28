import {
  convexOverlap, pointInPolygon, rectQuad, segmentIntersectsRect, type Guide, type Rect,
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
}
export interface SnapResult {
  x: number;
  y: number;
  guides: Guide[];
}

type Sized = Pick<Placement, 'width' | 'depth' | 'rotation'>;
type Positioned = Sized & Pick<Placement, 'x' | 'y'>;

export const normalizeRotation = (deg: number) => ((deg % 360) + 360) % 360;

export function footprint(p: Sized): { w: number; d: number } {
  const swapped = Math.round(normalizeRotation(p.rotation) / 90) % 2 === 1;
  return swapped ? { w: p.depth, d: p.width } : { w: p.width, d: p.depth };
}

export function rectOf(p: Positioned): Rect {
  const { w, d } = footprint(p);
  return { minX: p.x - w / 2, maxX: p.x + w / 2, minY: p.y - d / 2, maxY: p.y + d / 2 };
}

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

/** Va chạm theo mặt bằng và theo độ cao (tủ treo tường trên tủ dưới không va chạm). */
export function collides(p: Placement, others: Placement[]): boolean {
  const r = rectOf(p);
  return others.some((o) => o.id !== p.id && verticalOverlap(p, o) && rectsOverlap(r, rectOf(o)));
}

/** Nội thất chạm vách ngăn (vách thấp hơn chân nội thất treo tường thì không chạm). */
export function hitsPartition(p: Placement, partitions: Partition[] | undefined, roomHeight: number): boolean {
  if (!partitions?.length) return false;
  const quad = rectQuad(rectOf(p));
  return partitions.some((w) => p.elevation < (w.height ?? roomHeight) && convexOverlap(quad, partitionQuad(w)));
}

export function isPlacementValid(p: Placement, room: Room, items: Placement[]): boolean {
  return rectInsideRoom(rectOf(p), room) && !collides(p, items) && !hitsPartition(p, room.partitions, room.height);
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

/** Hút vào tường, cạnh/tâm module khác, rồi tới lưới. Tường ưu tiên khi bằng khoảng cách. */
export function computeSnap(p: Placement, room: Room, others: Placement[], opts: SnapOptions): SnapResult {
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
  return { x: sx.pos, y: sy.pos, guides };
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
