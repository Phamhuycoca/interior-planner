import { describe, expect, it } from 'vitest';
import { pinchView } from './pinch';

const view = { scale: 0.1, x: 50, y: 20 };
const toWorld = (v: typeof view, p: { x: number; y: number }) => ({ x: (p.x - v.x) / v.scale, y: (p.y - v.y) / v.scale });

describe('pinchView', () => {
  it('giãn hai ngón: phóng to quanh tâm, điểm dưới tâm đứng yên', () => {
    const center = { x: 200, y: 150 };
    const out = pinchView(view, { center, dist: 100 }, { center, dist: 200 }, 0.01, 2);
    expect(out.scale).toBeCloseTo(0.2, 9);
    const before = toWorld(view, center);
    const after = toWorld(out, center);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });

  it('chỉ dời tâm hai ngón: kéo khung nhìn đúng quãng đường, không đổi tỉ lệ', () => {
    const out = pinchView(view, { center: { x: 100, y: 100 }, dist: 120 }, { center: { x: 130, y: 90 }, dist: 120 }, 0.01, 2);
    expect(out.scale).toBeCloseTo(0.1, 9);
    expect(out.x).toBeCloseTo(80, 9);
    expect(out.y).toBeCloseTo(10, 9);
  });

  it('vừa chụm vừa dời: điểm mặt bằng dưới tâm cũ chạy theo tâm mới', () => {
    const prev = { center: { x: 100, y: 100 }, dist: 80 };
    const next = { center: { x: 160, y: 120 }, dist: 160 };
    const out = pinchView(view, prev, next, 0.01, 2);
    const w0 = toWorld(view, prev.center);
    const w1 = toWorld(out, next.center);
    expect(w1.x).toBeCloseTo(w0.x, 9);
    expect(w1.y).toBeCloseTo(w0.y, 9);
  });

  it('kẹp tỉ lệ trong giới hạn; khoảng cách 0 thì bỏ qua', () => {
    const c = { x: 0, y: 0 };
    expect(pinchView(view, { center: c, dist: 10 }, { center: c, dist: 10000 }, 0.02, 1.5).scale).toBe(1.5);
    expect(pinchView(view, { center: c, dist: 10000 }, { center: c, dist: 10 }, 0.02, 1.5).scale).toBe(0.02);
    expect(pinchView(view, { center: c, dist: 0 }, { center: c, dist: 50 }, 0.02, 1.5)).toBe(view);
  });
});
