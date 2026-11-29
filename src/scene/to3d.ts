import type { Placement, Vec2 } from './types';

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
