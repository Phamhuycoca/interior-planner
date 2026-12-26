import type { Placement, Vec2 } from '../types';

/**
 * Quy ước ánh xạ 2D -> 3D (thuần TS, có test):
 *  - 2D (x, y) mm  ->  3D (x, z) mét; trục Y của 3D là chiều cao.
 *  - Góc xoay 2D (chiều kim đồng hồ trên màn hình) -> rotation.y = -góc (three.js xoay ngược chiều).
 *  - "Mặt trước" module = +y cục bộ ở 2D = +z cục bộ ở 3D.
 */
export const MM = 0.001;

export function itemTransform(p: Placement) {
  return {
    position: [p.x * MM, p.elevation * MM + (p.height * MM) / 2, p.y * MM] as [number, number, number],
    rotationY: (-p.rotation * Math.PI) / 180,
  };
}

/** +1 nếu đa giác đi theo chiều kim đồng hồ trên màn hình (y hướng xuống), -1 nếu ngược lại. */
export function polygonSign(points: Vec2[]): 1 | -1 {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum >= 0 ? 1 : -1;
}

/** Tấm tường là plane một mặt, hướng vào trong phòng (nhìn từ ngoài vào thì trong suốt). */
export function wallTransform(a: Vec2, b: Vec2, sign: 1 | -1) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const nx = (sign * dy) / (len || 1); // pháp tuyến hướng ra ngoài, theo (x, z)
  const nz = (-sign * dx) / (len || 1);
  return {
    length: len * MM,
    center: [(a.x + b.x) / 2 * MM, (a.y + b.y) / 2 * MM] as [number, number], // (x, z)
    rotationY: Math.atan2(-nx, -nz), // plane +Z quay về phía trong phòng
  };
}

/** Khối hộp của vách ngăn trong 3D: tâm, kích thước, góc xoay quanh trục Y. */
export function partitionTransform(p: { a: Vec2; b: Vec2; thickness: number; height?: number }, roomHeight: number) {
  const dx = p.b.x - p.a.x;
  const dy = p.b.y - p.a.y;
  const height = (p.height ?? roomHeight) * MM;
  return {
    length: Math.hypot(dx, dy) * MM,
    thickness: p.thickness * MM,
    height,
    position: [((p.a.x + p.b.x) / 2) * MM, height / 2, ((p.a.y + p.b.y) / 2) * MM] as [number, number, number],
    rotationY: -Math.atan2(dy, dx), // trục x cục bộ của hộp chạy từ a sang b
  };
}

export interface WallHole {
  t0: number; // mm dọc theo tường tính từ đầu a
  t1: number;
  z0: number; // mm theo chiều cao
  z1: number;
}
export interface WallPiece extends WallHole {}

/** Các lỗ cửa nằm trên đoạn tường a→b (tâm cửa nằm trên đường tường, mặt trước vuông góc tường). */
export function wallHoles(items: Placement[], a: Vec2, b: Vec2, tol = 5): WallHole[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len === 0) return [];
  const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const out: WallHole[] = [];
  for (const o of items) {
    if (o.kind !== 'opening') continue;
    const dx = o.x - a.x;
    const dy = o.y - a.y;
    const t = dx * dir.x + dy * dir.y;
    const perp = -dx * dir.y + dy * dir.x;
    if (Math.abs(perp) > tol || t < -tol || t > len + tol) continue;
    const th = (o.rotation * Math.PI) / 180;
    if (Math.abs(-Math.sin(th) * dir.x + Math.cos(th) * dir.y) > Math.sin((1 * Math.PI) / 180)) continue; // mặt trước phải vuông góc tường
    out.push({ t0: t - o.width / 2, t1: t + o.width / 2, z0: o.elevation, z1: o.elevation + o.height });
  }
  return out;
}

/** Chia mặt tường (length × height) thành các hình chữ nhật còn lại sau khi đục lỗ cửa. */
export function wallPieces(length: number, height: number, holes: WallHole[]): WallPiece[] {
  const hs = holes
    .map((h) => ({ t0: Math.max(0, h.t0), t1: Math.min(length, h.t1), z0: Math.max(0, h.z0), z1: Math.min(height, h.z1) }))
    .filter((h) => h.t1 - h.t0 > 1 && h.z1 - h.z0 > 1)
    .sort((p, q) => p.t0 - q.t0);
  const pieces: WallPiece[] = [];
  let cursor = 0;
  for (const h of hs) {
    if (h.t0 > cursor + 1) pieces.push({ t0: cursor, t1: h.t0, z0: 0, z1: height }); // phần tường đặc trước lỗ
    const t0 = Math.max(h.t0, cursor);
    if (h.t1 > t0 + 1) {
      if (h.z1 < height - 1) pieces.push({ t0, t1: h.t1, z0: h.z1, z1: height }); // thanh ngang trên cửa
      if (h.z0 > 1) pieces.push({ t0, t1: h.t1, z0: 0, z1: h.z0 }); // phần dưới bệ cửa sổ
    }
    cursor = Math.max(cursor, h.t1);
  }
  if (length > cursor + 1) pieces.push({ t0: cursor, t1: length, z0: 0, z1: height });
  return pieces;
}
