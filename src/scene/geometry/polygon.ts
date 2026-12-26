import type { Vec2 } from '../types';

export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
export interface Guide {
  axis: 'x' | 'y'; // 'x' = đường dọc tại x = value, 'y' = đường ngang tại y = value
  value: number;
}

export function pointInPolygon(pt: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Nằm trong đa giác hoặc nằm trên cạnh (sai số `eps` mm). */
export function pointInOrOnPolygon(pt: Vec2, poly: Vec2[], eps = 1): boolean {
  if (pointInPolygon(pt, poly)) return true;
  return poly.some((a, i) => distToSegment(pt, a, poly[(i + 1) % poly.length]) <= eps);
}

const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const onSegment = (a: Vec2, b: Vec2, p: Vec2) =>
  Math.min(a.x, b.x) <= p.x && p.x <= Math.max(a.x, b.x) && Math.min(a.y, b.y) <= p.y && p.y <= Math.max(a.y, b.y);

/** Hai đoạn thẳng có điểm chung (kể cả chạm đầu mút hoặc chồng nhau). */
export function segmentsIntersect(p1: Vec2, p2: Vec2, p3: Vec2, p4: Vec2): boolean {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return (
    (d1 === 0 && onSegment(p3, p4, p1)) ||
    (d2 === 0 && onSegment(p3, p4, p2)) ||
    (d3 === 0 && onSegment(p1, p2, p3)) ||
    (d4 === 0 && onSegment(p1, p2, p4))
  );
}

/** Dương = đi theo chiều kim đồng hồ trên màn hình (y hướng xuống). */
export function signedArea(pts: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}
export const polygonArea = (pts: Vec2[]) => Math.abs(signedArea(pts));

/** Đa giác đơn: các cạnh không cắt/chạm nhau (trừ hai cạnh kề nhau ở đỉnh chung). */
export function isSimplePolygon(pts: Vec2[]): boolean {
  const n = pts.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue; // cạnh kề
      if (segmentsIntersect(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return false;
    }
  }
  return true;
}

/** Đoạn a-b có đi qua hình chữ nhật (đóng) hay không — Liang–Barsky. */
export function segmentIntersectsRect(a: Vec2, b: Vec2, r: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const clip = (p: number, q: number) => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  return clip(-dx, a.x - r.minX) && clip(dx, r.maxX - a.x) && clip(-dy, a.y - r.minY) && clip(dy, r.maxY - a.y);
}

export const rectQuad = (r: Rect): Vec2[] => [
  { x: r.minX, y: r.minY },
  { x: r.maxX, y: r.minY },
  { x: r.maxX, y: r.maxY },
  { x: r.minX, y: r.maxY },
];

/** Hai đa giác lồi chồng lên nhau (SAT). Chạm mép (chồng ≤ eps) không tính. */
export function convexOverlap(P: Vec2[], Q: Vec2[], eps = 1): boolean {
  for (const poly of [P, Q]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len === 0) continue;
      const nx = -(b.y - a.y) / len;
      const ny = (b.x - a.x) / len;
      const proj = (poly2: Vec2[]) => {
        let lo = Infinity;
        let hi = -Infinity;
        for (const p of poly2) {
          const v = p.x * nx + p.y * ny;
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
        return [lo, hi];
      };
      const [pl, ph] = proj(P);
      const [ql, qh] = proj(Q);
      if (Math.min(ph, qh) - Math.max(pl, ql) <= eps) return false;
    }
  }
  return true;
}

/** cos/sin theo độ, chính xác tuyệt đối với bội của 90° (tránh nhiễu kiểu 6e-17 làm hỏng so sánh chạm mép). */
export function cosSin(deg: number): { cos: number; sin: number } {
  const d = ((deg % 360) + 360) % 360;
  if (d === 0) return { cos: 1, sin: 0 };
  if (d === 90) return { cos: 0, sin: 1 };
  if (d === 180) return { cos: -1, sin: 0 };
  if (d === 270) return { cos: 0, sin: -1 };
  const r = (d * Math.PI) / 180;
  return { cos: Math.cos(r), sin: Math.sin(r) };
}

/**
 * Bốn góc hình chữ nhật w × d quay `deg` độ quanh tâm (cx, cy), cùng chiều với Konva (thuận chiều kim đồng hồ
 * trên màn hình, y hướng xuống). Thứ tự theo hệ cục bộ: trái-trên, phải-trên, phải-dưới, trái-dưới.
 */
export function orientedQuad(cx: number, cy: number, w: number, d: number, deg: number): Vec2[] {
  const { cos, sin } = cosSin(deg);
  const hw = w / 2;
  const hd = d / 2;
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([x, y]) => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos }));
}

export function bboxOf(pts: Vec2[]): Rect {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

/** Đoạn a-b chạm hoặc nằm trong đa giác lồi Q (dùng cho hình chữ nhật xoay). */
export function segmentIntersectsConvex(a: Vec2, b: Vec2, Q: Vec2[]): boolean {
  if (pointInPolygon(a, Q) || pointInPolygon(b, Q)) return true;
  for (let i = 0; i < Q.length; i++) {
    if (segmentsIntersect(a, b, Q[i], Q[(i + 1) % Q.length])) return true;
  }
  return false;
}
