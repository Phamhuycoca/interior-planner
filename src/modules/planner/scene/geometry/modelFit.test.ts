import { describe, expect, it } from 'vitest';
import { glbTooLargeMessage, isGlbHeader, MAX_GLB_BYTES } from '../../catalog/assets/glbHeader';
import { fitModel, rotatedBox, suggestDimsMm, type Box } from './modelFit';

// một cái ghế lệch tâm, không bắt đầu từ gốc tọa độ, để bắt lỗi dời/xoay
const chair: Box = { min: [-0.2, 0.1, -0.5], max: [0.4, 1.1, 0.3] };

/** Áp dụng đúng cây group: position ∘ scale ∘ rotationY lên các đỉnh của box, trả về box thế giới. */
function worldBox(box: Box, size: { w: number; h: number; d: number }, deg: number) {
  const f = fitModel(box, size, deg);
  const c = Math.cos(f.rotationY);
  const s = Math.sin(f.rotationY);
  const xs: number[] = [], ys: number[] = [], zs: number[] = [];
  for (const x of [box.min[0], box.max[0]])
    for (const y of [box.min[1], box.max[1]])
      for (const z of [box.min[2], box.max[2]]) {
        xs.push((x * c + z * s) * f.scale[0] + f.position[0]);
        ys.push(y * f.scale[1] + f.position[1]);
        zs.push((-x * s + z * c) * f.scale[2] + f.position[2]);
      }
  return { x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)], z: [Math.min(...zs), Math.max(...zs)] };
}

describe('fitModel', () => {
  it.each([0, 90, 180, 270])('vừa khít khối, tâm giữa, đáy chạm đáy khối (xoay %i°)', (deg) => {
    const size = { w: 0.6, h: 1.0, d: 0.7 };
    const b = worldBox(chair, size, deg);
    expect(b.x[0]).toBeCloseTo(-0.3, 9);
    expect(b.x[1]).toBeCloseTo(0.3, 9);
    expect(b.y[0]).toBeCloseTo(-0.5, 9);
    expect(b.y[1]).toBeCloseTo(0.5, 9);
    expect(b.z[0]).toBeCloseTo(-0.35, 9);
    expect(b.z[1]).toBeCloseTo(0.35, 9);
  });

  it('không chia cho 0 với mô hình phẳng', () => {
    const flat: Box = { min: [0, 0, 0], max: [1, 0, 1] };
    const f = fitModel(flat, { w: 1, h: 1, d: 1 }, 0);
    expect(f.scale.every(Number.isFinite)).toBe(true);
  });

  it('xoay 90° đổi chỗ chiều rộng và chiều sâu', () => {
    const r = rotatedBox({ min: [0, 0, 0], max: [2, 1, 4] }, 90);
    expect(r.max[0] - r.min[0]).toBeCloseTo(4, 9);
    expect(r.max[2] - r.min[2]).toBeCloseTo(2, 9);
  });
});

describe('suggestDimsMm', () => {
  it('đoán đơn vị m / cm / mm', () => {
    expect(suggestDimsMm([0.6, 1.1, 0.65])).toEqual({ width: 600, depth: 650, height: 1100, unit: 'm' });
    expect(suggestDimsMm([60, 110, 65])).toEqual({ width: 600, depth: 650, height: 1100, unit: 'cm' });
    expect(suggestDimsMm([600, 1100, 650])).toEqual({ width: 600, depth: 650, height: 1100, unit: 'mm' }); // 1100 đơn vị cao: coi là mm
    expect(suggestDimsMm([1200, 2200, 650])).toEqual({ width: 1200, depth: 650, height: 2200, unit: 'mm' });
  });
});

describe('isGlbHeader', () => {
  const make = (magic: number, version: number, length: number, bytes = 24) => {
    const buf = new ArrayBuffer(bytes);
    const v = new DataView(buf);
    v.setUint32(0, magic, true);
    v.setUint32(4, version, true);
    v.setUint32(8, length, true);
    return buf;
  };
  it('nhận GLB đúng, từ chối file sai/cụt', () => {
    expect(isGlbHeader(make(0x46546c67, 2, 24))).toBe(true);
    expect(isGlbHeader(make(0x46546c67, 1, 24))).toBe(false); // sai version
    expect(isGlbHeader(make(0x12345678, 2, 24))).toBe(false); // sai magic
    expect(isGlbHeader(make(0x46546c67, 2, 9999))).toBe(false); // length không khớp (file bị cắt)
    expect(isGlbHeader(new ArrayBuffer(8))).toBe(false);
  });
});

describe('glbTooLargeMessage', () => {
  it('nói rõ dung lượng file và mức tối đa', () => {
    expect(MAX_GLB_BYTES).toBe(50_000_000);
    const m = glbTooLargeMessage(22_400_000);
    expect(m).toContain('22.4 MB');
    expect(m).toContain('50.0 MB');
  });
});
