import { describe, expect, it } from 'vitest';
import { doorLeaves, swingArc } from './symbols';

describe('swingArc', () => {
  it('đi từ cánh mở vuông góc tới cánh đóng, mọi điểm cách bản lề đúng bán kính', () => {
    const pts = swingArc(-450, 900, 1);
    expect(pts.slice(0, 2)).toEqual([-450, 900]); // cánh mở
    expect(pts[pts.length - 2]).toBeCloseTo(450, 9); // đầu kia của cửa
    expect(pts[pts.length - 1]).toBeCloseTo(0, 9);
    for (let i = 0; i < pts.length; i += 2) expect(Math.hypot(pts[i] + 450, pts[i + 1])).toBeCloseTo(900, 9);
  });
  it('hướng đóng ngược lại khi bản lề bên phải', () => {
    const pts = swingArc(450, 900, -1);
    expect(pts[pts.length - 2]).toBeCloseTo(-450, 9);
  });
});

describe('doorLeaves', () => {
  it('cửa 1 cánh: một cánh, bản lề trái hoặc phải', () => {
    expect(doorLeaves(900, 'single', 'left')).toHaveLength(1);
    expect(doorLeaves(900, 'single', 'left')[0].leaf).toEqual([-450, 0, -450, 900]);
    expect(doorLeaves(900, 'single', 'right')[0].leaf).toEqual([450, 0, 450, 900]);
  });
  it('cửa 2 cánh: hai cánh mỗi cánh nửa chiều rộng, hai cung gặp nhau ở giữa', () => {
    const [l, r] = doorLeaves(1600, 'double');
    expect(l.leaf).toEqual([-800, 0, -800, 800]);
    expect(r.leaf).toEqual([800, 0, 800, 800]);
    expect(l.arc[l.arc.length - 2]).toBeCloseTo(0, 9);
    expect(r.arc[r.arc.length - 2]).toBeCloseTo(0, 9);
  });
});
