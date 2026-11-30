/**
 * Ký hiệu 2D của cửa trong hệ tọa độ cục bộ của module: x chạy dọc tường, y > 0 là mặt trước (phía cánh mở).
 * Thuần số học để kiểm tra được.
 */

/** Cung quét của cánh cửa: tâm tại bản lề (hx, 0), bán kính r, từ cánh mở vuông góc (hx, r) tới cánh đóng (hx + dir·r, 0). */
export function swingArc(hx: number, r: number, dir: 1 | -1, steps = 12): number[] {
  const pts: number[] = [];
  for (let k = 0; k <= steps; k++) {
    const phi = (Math.PI / 2) * (k / steps);
    pts.push(hx + dir * r * Math.sin(phi), r * Math.cos(phi));
  }
  return pts;
}

export interface DoorLeaf {
  leaf: number[]; // cánh đang mở 90°: từ bản lề ra phía trước
  arc: number[]; // cung quét
}

/** Cánh cửa theo kiểu: 1 cánh (bản lề trái/phải) hoặc 2 cánh. */
export function doorLeaves(width: number, swing: 'single' | 'double', hinge: 'left' | 'right' = 'left'): DoorLeaf[] {
  const one = (hx: number, r: number, dir: 1 | -1): DoorLeaf => ({ leaf: [hx, 0, hx, r], arc: swingArc(hx, r, dir) });
  if (swing === 'double') return [one(-width / 2, width / 2, 1), one(width / 2, width / 2, -1)];
  return hinge === 'right' ? [one(width / 2, width, -1)] : [one(-width / 2, width, 1)];
}
