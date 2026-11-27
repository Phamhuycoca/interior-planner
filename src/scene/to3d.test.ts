import { describe, expect, it } from 'vitest';
import { itemTransform, polygonSign, wallTransform } from './to3d';
import type { Placement } from './types';

const item = (rotation: number): Placement => ({
  id: 'a', moduleId: 'm', x: 1000, y: 2000, rotation, width: 1000, depth: 500, height: 800,
  elevation: 1400, materials: {},
});

// hướng +z cục bộ (mặt trước) sau khi xoay quanh Y một góc φ: (sinφ, cosφ) trên (x, z)
const front3D = (rotationY: number) => [Math.sin(rotationY), Math.cos(rotationY)];
// hướng +y cục bộ ở 2D sau khi xoay thuận chiều kim đồng hồ θ (y hướng xuống): (-sinθ, cosθ)
const front2D = (deg: number) => [-Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];

describe('itemTransform', () => {
  it('đổi mm -> m, y = độ cao treo + nửa chiều cao', () => {
    const [x, y, z] = itemTransform(item(0)).position;
    expect(x).toBeCloseTo(1, 9);
    expect(y).toBeCloseTo(1.8, 9);
    expect(z).toBeCloseTo(2, 9);
  });
  it('mặt trước 3D khớp mặt trước 2D ở mọi góc', () => {
    for (const deg of [0, 90, 180, 270]) {
      const [x3, z3] = front3D(itemTransform(item(deg)).rotationY);
      const [x2, y2] = front2D(deg);
      expect(x3).toBeCloseTo(x2, 9);
      expect(z3).toBeCloseTo(y2, 9);
    }
  });
});

describe('wallTransform', () => {
  const rect = [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }];
  const lShape = [
    { x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 2000 },
    { x: 2000, y: 2000 }, { x: 2000, y: 4000 }, { x: 0, y: 4000 },
  ];
  const reversed = [...rect].reverse();

  const allFaceInward = (pts: { x: number; y: number }[], probe: { x: number; y: number }) => {
    const sign = polygonSign(pts);
    return pts.every((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const w = wallTransform(a, b, sign);
      const normal = front3D(w.rotationY); // mặt hiển thị của tấm tường
      const toProbe = [probe.x * 0.001 - w.center[0], probe.y * 0.001 - w.center[1]];
      return normal[0] * toProbe[0] + normal[1] * toProbe[1] > 0;
    });
  };

  it('mọi tấm tường hướng mặt vào trong (chữ nhật, cả hai chiều đi vòng)', () => {
    expect(allFaceInward(rect, { x: 2000, y: 1500 })).toBe(true);
    expect(allFaceInward(reversed, { x: 2000, y: 1500 })).toBe(true);
  });
  it('phòng chữ L: tường hướng vào phần sàn gần nó', () => {
    expect(polygonSign(lShape)).toBe(1);
    const w = wallTransform(lShape[0], lShape[1], 1); // tường trên cùng
    expect(front3D(w.rotationY)[1]).toBeCloseTo(1, 9); // quay về +z (xuống mặt bằng)
  });
  it('chiều dài đúng', () => {
    expect(wallTransform(rect[0], rect[1], 1).length).toBeCloseTo(4, 9);
  });
});
