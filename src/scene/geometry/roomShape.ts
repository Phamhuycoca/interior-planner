import {
  distToSegment, isSimplePolygon, pointInOrOnPolygon, polygonArea, signedArea, type Guide,
} from './polygon';
import type { OutlineVertex, Partition, Room, Vec2 } from '../types';

export const MAX_VERTICES = 40;
export const MIN_EDGE = 300; // mm
export const MAX_RADIUS = 5000;
export const MIN_AREA = 2_000_000; // mm² = 2 m²
export const COORD_LIMIT = 100_000;
export const MAX_PARTITIONS = 30;
export const MIN_PARTITION = 300;
export const MIN_THICKNESS = 20;
export const MAX_THICKNESS = 500;
export const DEFAULT_THICKNESS = 100;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const clean = (v: number) => Math.round(v * 1e6) / 1e6; // bỏ nhiễu dấu phẩy động (600.0000000000001 -> 600)

/** Làm sạch: làm tròn mm, kẹp tọa độ, bỏ đỉnh trùng/hỏng, luôn đi theo chiều kim đồng hồ. */
export function normalizeOutline(vs: readonly OutlineVertex[]): OutlineVertex[] {
  const out: OutlineVertex[] = [];
  for (const v of vs.slice(0, MAX_VERTICES)) {
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
    const x = Math.round(clamp(v.x, -COORD_LIMIT, COORD_LIMIT));
    const y = Math.round(clamp(v.y, -COORD_LIMIT, COORD_LIMIT));
    const r = Number.isFinite(v.radius) ? Math.round(clamp(v.radius ?? 0, 0, MAX_RADIUS)) : 0;
    const last = out[out.length - 1];
    if (last && last.x === x && last.y === y) continue;
    out.push(r > 0 ? { x, y, radius: r } : { x, y });
  }
  while (out.length > 1 && out[0].x === out[out.length - 1].x && out[0].y === out[out.length - 1].y) out.pop();
  if (out.length >= 3 && signedArea(out) < 0) out.reverse();
  return out;
}

/**
 * Chuyển các đỉnh (có bán kính bo góc) thành đa giác phẳng: mỗi góc bo được thay bằng cung tròn
 * tiếp xúc hai cạnh, chia thành các đoạn ≤ `maxStep` radian. Bán kính tự thu nhỏ nếu cạnh quá ngắn.
 */
export function roundOutline(vs: readonly OutlineVertex[], maxStep = Math.PI / 12): Vec2[] {
  const n = vs.length;
  if (n < 3) return vs.map(({ x, y }) => ({ x, y }));
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const V = vs[i];
    const P = vs[(i - 1 + n) % n];
    const N = vs[(i + 1) % n];
    const keep = () => out.push({ x: V.x, y: V.y });
    const r = V.radius ?? 0;
    if (r <= 0) {
      keep();
      continue;
    }
    const l1 = Math.hypot(P.x - V.x, P.y - V.y);
    const l2 = Math.hypot(N.x - V.x, N.y - V.y);
    if (l1 === 0 || l2 === 0) {
      keep();
      continue;
    }
    const u1 = { x: (P.x - V.x) / l1, y: (P.y - V.y) / l1 };
    const u2 = { x: (N.x - V.x) / l2, y: (N.y - V.y) / l2 };
    const theta = Math.acos(clamp(u1.x * u2.x + u1.y * u2.y, -1, 1)); // góc trong giữa hai cạnh
    if (theta < 1e-3 || Math.PI - theta < 1e-3) {
      keep(); // quá nhọn hoặc thẳng hàng: không bo
      continue;
    }
    const half = theta / 2;
    const room = (len: number, nb: OutlineVertex) => ((nb.radius ?? 0) > 0 ? len / 2 : len - 1);
    const d = Math.min(r / Math.tan(half), room(l1, P), room(l2, N)); // khoảng cách từ đỉnh tới điểm tiếp xúc
    if (d <= 0) {
      keep();
      continue;
    }
    const rEff = d * Math.tan(half);
    const t1 = { x: clean(V.x + u1.x * d), y: clean(V.y + u1.y * d) };
    const t2 = { x: clean(V.x + u2.x * d), y: clean(V.y + u2.y * d) };
    const bx = u1.x + u2.x;
    const by = u1.y + u2.y;
    const bl = Math.hypot(bx, by);
    const dc = rEff / Math.sin(half);
    const c = { x: V.x + (bx / bl) * dc, y: V.y + (by / bl) * dc };
    const a1 = Math.atan2(t1.y - c.y, t1.x - c.x);
    const a2 = Math.atan2(t2.y - c.y, t2.x - c.x);
    let delta = a2 - a1;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    const steps = Math.max(1, Math.ceil(Math.abs(delta) / maxStep));
    out.push(t1); // đầu/cuối cung giữ đúng tọa độ tiếp điểm để cạnh thẳng vẫn song song trục
    for (let k = 1; k < steps; k++) {
      const a = a1 + (delta * k) / steps;
      out.push({ x: clean(c.x + rEff * Math.cos(a)), y: clean(c.y + rEff * Math.sin(a)) });
    }
    out.push(t2);
  }
  // hai góc bo kề nhau có thể dùng hết cạnh nên tiếp điểm trùng nhau: bỏ điểm lặp
  const dedup = out.filter((p, i) => {
    const prev = out[(i - 1 + out.length) % out.length];
    return !(p.x === prev.x && p.y === prev.y);
  });
  return dedup;
}

export function outlineEdges(vs: readonly Vec2[]): { a: Vec2; b: Vec2; length: number }[] {
  return vs.map((a, i) => {
    const b = vs[(i + 1) % vs.length];
    return { a, b, length: Math.hypot(b.x - a.x, b.y - a.y) };
  });
}

/** Lỗi (tiếng Việt) nếu hình dạng không dùng được; null nếu hợp lệ. Kiểm tra trên các đỉnh gốc, chưa bo góc. */
export function validateOutline(raw: readonly OutlineVertex[]): string | null {
  if (raw.length > MAX_VERTICES) return `Tối đa ${MAX_VERTICES} đỉnh`;
  const vs = normalizeOutline(raw);
  if (vs.length < 3) return 'Phòng cần ít nhất 3 đỉnh';
  if (outlineEdges(vs).some((e) => e.length < MIN_EDGE)) return `Mỗi cạnh dài tối thiểu ${MIN_EDGE} mm`;
  if (!isSimplePolygon(vs)) return 'Các cạnh của phòng không được cắt nhau';
  if (polygonArea(vs) < MIN_AREA) return 'Diện tích phòng quá nhỏ (tối thiểu 2 m²)';
  return null;
}

/** Đỉnh gốc của phòng: phòng vẽ tự do thì lấy từ layout, còn lại lấy đa giác sàn. */
export function outlineOf(room: Pick<Room, 'layout' | 'points'>): OutlineVertex[] {
  return room.layout?.kind === 'poly' ? room.layout.vertices : room.points.map((p) => ({ x: p.x, y: p.y }));
}

export function insertVertex(vs: readonly OutlineVertex[], edgeIndex: number, at?: Vec2): OutlineVertex[] {
  const n = vs.length;
  const a = vs[edgeIndex];
  const b = vs[(edgeIndex + 1) % n];
  const p = at ?? { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) };
  return [...vs.slice(0, edgeIndex + 1), { x: p.x, y: p.y }, ...vs.slice(edgeIndex + 1)];
}

export function removeVertex(vs: readonly OutlineVertex[], i: number): OutlineVertex[] {
  return vs.length <= 3 ? [...vs] : vs.filter((_, k) => k !== i);
}

export function moveVertex(vs: readonly OutlineVertex[], i: number, p: Vec2): OutlineVertex[] {
  return vs.map((v, k) => (k === i ? { ...v, x: p.x, y: p.y } : v));
}

/** Đổi chiều dài cạnh i→i+1 bằng cách dời đỉnh i+1 dọc theo cạnh (đỉnh i đứng yên). */
export function setEdgeLength(vs: readonly OutlineVertex[], i: number, length: number): OutlineVertex[] {
  const n = vs.length;
  const a = vs[i];
  const j = (i + 1) % n;
  const b = vs[j];
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d === 0 || !(length > 0)) return [...vs];
  const k = length / d;
  return moveVertex(vs, j, { x: Math.round(a.x + (b.x - a.x) * k), y: Math.round(a.y + (b.y - a.y) * k) });
}

/** Hút điểm kéo vào thẳng hàng (x hoặc y) với các điểm tham chiếu, nếu không thì vào lưới. */
export function snapVertex(
  pt: Vec2,
  refs: readonly Vec2[],
  grid: number,
  threshold: number,
): { x: number; y: number; guides: Guide[] } {
  let bx: number | null = null;
  let by: number | null = null;
  for (const r of refs) {
    if (Math.abs(r.x - pt.x) <= threshold && (bx === null || Math.abs(r.x - pt.x) < Math.abs(bx - pt.x))) bx = r.x;
    if (Math.abs(r.y - pt.y) <= threshold && (by === null || Math.abs(r.y - pt.y) < Math.abs(by - pt.y))) by = r.y;
  }
  const guides: Guide[] = [];
  let x = pt.x;
  let y = pt.y;
  if (bx !== null) {
    x = bx;
    guides.push({ axis: 'x', value: bx });
  } else if (grid > 0) x = Math.round(pt.x / grid) * grid;
  if (by !== null) {
    y = by;
    guides.push({ axis: 'y', value: by });
  } else if (grid > 0) y = Math.round(pt.y / grid) * grid;
  return { x, y, guides };
}

// ---------- vách ngăn ----------

export const partitionLength = (p: Pick<Partition, 'a' | 'b'>) => Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);

/** Hình chữ nhật (có độ dày) của vách, theo thứ tự đỉnh liên tục. */
export function partitionQuad(p: Pick<Partition, 'a' | 'b' | 'thickness'>): Vec2[] {
  const len = partitionLength(p) || 1;
  const nx = (-(p.b.y - p.a.y) / len) * (p.thickness / 2);
  const ny = ((p.b.x - p.a.x) / len) * (p.thickness / 2);
  return [
    { x: p.a.x + nx, y: p.a.y + ny },
    { x: p.b.x + nx, y: p.b.y + ny },
    { x: p.b.x - nx, y: p.b.y - ny },
    { x: p.a.x - nx, y: p.a.y - ny },
  ];
}

export function validatePartition(p: Partition, room: Pick<Room, 'points'>): string | null {
  const nums = [p.a.x, p.a.y, p.b.x, p.b.y, p.thickness];
  if (!nums.every(Number.isFinite)) return 'Vách ngăn có số liệu không hợp lệ';
  if (partitionLength(p) < MIN_PARTITION) return `Vách ngăn dài tối thiểu ${MIN_PARTITION} mm`;
  if (p.thickness < MIN_THICKNESS || p.thickness > MAX_THICKNESS) {
    return `Độ dày vách từ ${MIN_THICKNESS} đến ${MAX_THICKNESS} mm`;
  }
  if (p.height !== undefined && !(p.height >= 100 && p.height <= 6000)) return 'Chiều cao vách từ 100 đến 6000 mm';
  for (let k = 0; k <= 8; k++) {
    const t = k / 8; // dọc theo vách đều phải nằm trong phòng (phòng lõm thì vách không được cắt ra ngoài)
    const pt = { x: p.a.x + (p.b.x - p.a.x) * t, y: p.a.y + (p.b.y - p.a.y) * t };
    if (!pointInOrOnPolygon(pt, room.points, 1)) return 'Vách ngăn phải nằm trong phòng';
  }
  return null;
}

/** Đoạn nằm trong phòng dài nhất trên đường ngang y; null nếu đường ngang không cắt phòng. */
export function longestChord(points: readonly Vec2[], y: number): { x1: number; x2: number } | null {
  const xs: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
  }
  xs.sort((p, q) => p - q);
  let best: { x1: number; x2: number } | null = null;
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (!best || xs[i + 1] - xs[i] > best.x2 - best.x1) best = { x1: xs[i], x2: xs[i + 1] };
  }
  return best;
}

export { distToSegment };

/** Điểm gần nhất trên chu vi đa giác (dùng để dính đầu vách vào tường). */
export function nearestOnBoundary(pt: Vec2, poly: readonly Vec2[]): { point: Vec2; dist: number } | null {
  let best: { point: Vec2; dist: number } | null = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : clamp(((pt.x - a.x) * dx + (pt.y - a.y) * dy) / len2, 0, 1);
    const q = { x: a.x + t * dx, y: a.y + t * dy };
    const dist = Math.hypot(pt.x - q.x, pt.y - q.y);
    if (!best || dist < best.dist) best = { point: q, dist };
  }
  return best;
}
