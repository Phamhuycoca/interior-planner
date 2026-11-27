export type Vec3 = [number, number, number];
export interface Box {
  min: Vec3;
  max: Vec3;
}

/** Bounding box sau khi xoay quanh trục Y một góc `deg` (cùng quy ước với three.js rotation.y). */
export function rotatedBox(box: Box, deg: number): Box {
  const th = (deg * Math.PI) / 180;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const xs: number[] = [];
  const zs: number[] = [];
  for (const x of [box.min[0], box.max[0]]) {
    for (const z of [box.min[2], box.max[2]]) {
      xs.push(x * c + z * s);
      zs.push(-x * s + z * c);
    }
  }
  return { min: [Math.min(...xs), box.min[1], Math.min(...zs)], max: [Math.max(...xs), box.max[1], Math.max(...zs)] };
}

/**
 * Co giãn + dời mô hình để vừa khít khối w × h × d (mét), tâm ở giữa theo mặt bằng, đáy chạm đáy khối.
 * Cây group: position -> scale -> rotation(Y) -> mô hình.
 */
export function fitModel(box: Box, size: { w: number; h: number; d: number }, rotationDeg: number) {
  const r = rotatedBox(box, rotationDeg);
  const safe = (target: number, actual: number) => (actual > 1e-9 ? target / actual : 1);
  const scale: Vec3 = [
    safe(size.w, r.max[0] - r.min[0]),
    safe(size.h, r.max[1] - r.min[1]),
    safe(size.d, r.max[2] - r.min[2]),
  ];
  const cx = (r.min[0] + r.max[0]) / 2;
  const cz = (r.min[2] + r.max[2]) / 2;
  const position: Vec3 = [-cx * scale[0], -size.h / 2 - r.min[1] * scale[1], -cz * scale[2]];
  return { scale, position, rotationY: (rotationDeg * Math.PI) / 180 };
}

/** Đoán đơn vị của mô hình (m / cm / mm) từ kích thước lớn nhất, trả về mm. Chỉ là gợi ý. */
export function suggestDimsMm(size: Vec3): { width: number; depth: number; height: number; unit: 'm' | 'cm' | 'mm' } {
  const max = Math.max(...size);
  const [k, unit] = max <= 10 ? ([1000, 'm'] as const) : max <= 1000 ? ([10, 'cm'] as const) : ([1, 'mm'] as const);
  return { width: Math.round(size[0] * k), depth: Math.round(size[2] * k), height: Math.round(size[1] * k), unit };
}
