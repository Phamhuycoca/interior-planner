import { describe, expect, it } from 'vitest';
import { isSimplePolygon, pointInPolygon, polygonArea, signedArea } from './polygon';
import {
  insertVertex, longestChord, MAX_VERTICES, moveVertex, normalizeOutline, outlineEdges, outlineOf,
  partitionQuad, removeVertex, roundOutline, setEdgeLength, snapVertex, validateOutline, validatePartition,
} from './roomShape';
import type { OutlineVertex } from '../types';

const rect = (r = 0): OutlineVertex[] =>
  [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }].map((v) => (r ? { ...v, radius: r } : v));

describe('normalizeOutline', () => {
  it('làm tròn mm, bỏ đỉnh trùng và đỉnh hỏng, bỏ bán kính 0', () => {
    const out = normalizeOutline([
      { x: 0.4, y: 0, radius: 0 }, { x: 0, y: 0 }, { x: NaN, y: 5 }, { x: 4000.6, y: 0 }, { x: 4001, y: 3000 }, { x: 0, y: 3000 }, { x: 0, y: 0 },
    ]);
    expect(out).toEqual([{ x: 0, y: 0 }, { x: 4001, y: 0 }, { x: 4001, y: 3000 }, { x: 0, y: 3000 }]);
  });
  it('luôn đi theo chiều kim đồng hồ (đảo nếu ngược), giữ bán kính theo đỉnh', () => {
    const ccw = [...rect()].reverse().map((v, i) => (i === 0 ? { ...v, radius: 300 } : v));
    const out = normalizeOutline(ccw);
    expect(signedArea(out)).toBeGreaterThan(0);
    expect(out.find((v) => v.radius === 300)).toMatchObject({ x: 0, y: 3000 });
  });
  it('giới hạn số đỉnh và kẹp bán kính', () => {
    const many = Array.from({ length: 100 }, (_, i) => ({ x: Math.cos(i) * 1000, y: Math.sin(i) * 1000 }));
    expect(normalizeOutline(many).length).toBeLessThanOrEqual(MAX_VERTICES);
    expect(normalizeOutline(rect(99999))[0].radius).toBe(5000);
  });
});

describe('roundOutline (bo góc)', () => {
  it('không bán kính thì giữ nguyên đa giác', () => {
    expect(roundOutline(rect())).toEqual(rect());
  });

  it('bo một góc: diện tích giảm đúng bằng phần góc bị cắt, mọi điểm nằm trong hình gốc', () => {
    const vs = rect();
    vs[2] = { ...vs[2], radius: 500 };
    const pts = roundOutline(vs);
    expect(pts.length).toBeGreaterThan(4);
    const expected = 12_000_000 - 500 * 500 * (1 - Math.PI / 4); // trừ phần góc
    expect(Math.abs(polygonArea(pts) - expected)).toBeLessThan(5000); // sai số do xấp xỉ cung bằng đoạn thẳng
    expect(signedArea(pts)).toBeGreaterThan(0);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(-1e-6);
      expect(p.x).toBeLessThanOrEqual(4000 + 1e-6);
      expect(p.y).toBeLessThanOrEqual(3000 + 1e-6);
    }
    expect(pointInPolygon({ x: 3990, y: 2990 }, pts)).toBe(false); // sát đỉnh góc đã bị bo bỏ đi
    expect(isSimplePolygon(pts)).toBe(true);
  });

  it('điểm tiếp xúc nằm đúng trên cạnh nên cạnh thẳng vẫn song song trục (để hút vào được)', () => {
    const pts = roundOutline(rect(600));
    const top = pts.filter((p) => p.y === 0);
    expect(top.length).toBe(2); // hai tiếp điểm trên cạnh trên, y chính xác bằng 0
    expect(top.map((p) => p.x).sort((a, b) => a - b)).toEqual([600, 3400]);
  });

  it('bán kính quá lớn tự thu nhỏ để không đè lên góc kề', () => {
    const pts = roundOutline(rect(100000));
    expect(isSimplePolygon(pts)).toBe(true);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(-1e-6);
      expect(p.x).toBeLessThanOrEqual(4000 + 1e-6);
      expect(p.y).toBeGreaterThanOrEqual(-1e-6);
      expect(p.y).toBeLessThanOrEqual(3000 + 1e-6);
    }
  });

  it('góc thẳng hàng hoặc quá nhọn thì bỏ qua bo, không sinh NaN', () => {
    const straight: OutlineVertex[] = [{ x: 0, y: 0 }, { x: 2000, y: 0, radius: 500 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }];
    const pts = roundOutline(straight);
    expect(pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
    expect(pts.length).toBe(5);
  });
});

describe('validateOutline', () => {
  it('hình hợp lệ', () => expect(validateOutline(rect())).toBeNull());
  it('thiếu đỉnh / cạnh quá ngắn / tự cắt / diện tích quá nhỏ', () => {
    expect(validateOutline([{ x: 0, y: 0 }, { x: 5000, y: 0 }])).toMatch(/3 đỉnh/);
    expect(validateOutline([{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 5000, y: 100 }])).toMatch(/cạnh/i);
    expect(validateOutline([{ x: 0, y: 0 }, { x: 4000, y: 3000 }, { x: 4000, y: 0 }, { x: 0, y: 3000 }])).toMatch(/cắt nhau/);
    expect(validateOutline([{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }])).toMatch(/Diện tích/);
  });
  it('phòng 5 góc xiên hợp lệ', () => {
    expect(validateOutline([{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 6000, y: 2500 }, { x: 3000, y: 4500 }, { x: 0, y: 3200 }])).toBeNull();
  });
});

describe('sửa đỉnh', () => {
  it('chèn đỉnh vào giữa cạnh (kể cả cạnh cuối nối về đỉnh đầu)', () => {
    expect(insertVertex(rect(), 0)[1]).toEqual({ x: 2000, y: 0 });
    const last = insertVertex(rect(), 3);
    expect(last).toHaveLength(5);
    expect(last[4]).toEqual({ x: 0, y: 1500 });
  });
  it('xóa đỉnh nhưng không xuống dưới 3', () => {
    expect(removeVertex(rect(), 1)).toHaveLength(3);
    expect(removeVertex(removeVertex(rect(), 1), 0)).toHaveLength(3);
  });
  it('dời đỉnh giữ nguyên bán kính', () => {
    const out = moveVertex(rect(300), 1, { x: 4500, y: 100 });
    expect(out[1]).toEqual({ x: 4500, y: 100, radius: 300 });
  });
  it('đổi chiều dài cạnh: đỉnh sau chạy dọc theo cạnh, đỉnh trước đứng yên', () => {
    const out = setEdgeLength(rect(), 0, 5000);
    expect(out[0]).toEqual({ x: 0, y: 0 });
    expect(out[1]).toEqual({ x: 5000, y: 0 });
    const diag = setEdgeLength([{ x: 0, y: 0 }, { x: 3000, y: 4000 }, { x: 0, y: 6000 }], 0, 10000);
    expect(outlineEdges(diag)[0].length).toBeCloseTo(10000, -1);
    expect(setEdgeLength(rect(), 0, -5)).toEqual(rect());
  });
  it('outlineOf lấy đỉnh gốc từ layout poly, hoặc từ đa giác sàn', () => {
    const vs = rect(400);
    expect(outlineOf({ layout: { kind: 'poly', vertices: vs }, points: [] })).toBe(vs);
    expect(outlineOf({ points: [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }] })).toEqual([{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }]);
  });
});

describe('snapVertex', () => {
  const refs = [{ x: 1000, y: 2000 }, { x: 4000, y: 0 }];
  it('thẳng hàng với điểm khác trong ngưỡng, kèm đường guide', () => {
    const r = snapVertex({ x: 1010, y: 1500 }, refs, 50, 30);
    expect(r.x).toBe(1000);
    expect(r.guides).toEqual([{ axis: 'x', value: 1000 }]);
    expect(r.y).toBe(1500); // y rơi vào lưới 50
  });
  it('không có gì để hút thì rơi về lưới', () => {
    const r = snapVertex({ x: 2237, y: 777 }, refs, 50, 30);
    expect([r.x, r.y]).toEqual([2250, 800]);
    expect(r.guides).toHaveLength(0);
  });
});

describe('vách ngăn', () => {
  const room = { points: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }] };
  const w = (a: [number, number], b: [number, number], extra = {}) => ({ id: 'w', a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, thickness: 100, ...extra });

  it('hình chữ nhật của vách có độ dày đúng', () => {
    const q = partitionQuad(w([1000, 1000], [3000, 1000]));
    const ys = q.map((p) => p.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(100, 9);
    expect(polygonArea(q)).toBeCloseTo(2000 * 100, 6);
  });

  it('hợp lệ khi nằm trong phòng (kể cả chạm tường); từ chối khi quá ngắn, ra ngoài, dày/mỏng bất thường', () => {
    expect(validatePartition(w([0, 1500], [4000, 1500]), room)).toBeNull();
    expect(validatePartition(w([1000, 1000], [1100, 1000]), room)).toMatch(/dài tối thiểu/);
    expect(validatePartition(w([1000, 1000], [5000, 1000]), room)).toMatch(/trong phòng/);
    expect(validatePartition(w([1000, 1000], [3000, 1000], { thickness: 5 }), room)).toMatch(/dày/);
    expect(validatePartition(w([1000, 1000], [3000, 1000], { height: 10 }), room)).toMatch(/cao/);
    expect(validatePartition(w([1000, NaN], [3000, 1000]), room)).toMatch(/không hợp lệ/);
  });

  it('phòng chữ L: vách không được cắt ra ngoài qua góc lõm', () => {
    const L = { points: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 2000 }, { x: 2000, y: 2000 }, { x: 2000, y: 4000 }, { x: 0, y: 4000 }] };
    expect(validatePartition(w([1000, 500], [1000, 3500]), L)).toBeNull();
    expect(validatePartition(w([3900, 500], [500, 3900]), L)).toMatch(/trong phòng/); // đường chéo đi qua vùng khuyết của chữ L
    expect(validatePartition(w([3500, 500], [500, 3500]), L)).toBeNull(); // đi đúng qua góc lõm nhưng vẫn nằm trong phòng
  });

  it('longestChord: đoạn dài nhất trong phòng trên một đường ngang', () => {
    expect(longestChord(room.points, 1500)).toEqual({ x1: 0, x2: 4000 });
    const U = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 2000 }, { x: 3000, y: 2000 }, { x: 3000, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 4000 }, { x: 0, y: 4000 }];
    expect(longestChord(U, 1000)).toEqual({ x1: 0, x2: 1000 }); // hai cánh chữ U rời nhau, lấy đoạn dài nhất
    expect(longestChord(U, 3000)).toEqual({ x1: 0, x2: 4000 });
    expect(longestChord(room.points, 99999)).toBeNull();
  });
});

import { nearestOnBoundary } from './roomShape';

describe('nearestOnBoundary', () => {
  const sq = [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }];
  it('chiếu điểm lên tường gần nhất', () => {
    const r = nearestOnBoundary({ x: 3980, y: 1500 }, sq)!;
    expect(r.point).toEqual({ x: 4000, y: 1500 });
    expect(r.dist).toBe(20);
  });
  it('gần góc thì dính đúng đỉnh, đa giác rỗng thì null', () => {
    expect(nearestOnBoundary({ x: 4100, y: -50 }, sq)!.point).toEqual({ x: 4000, y: 0 });
    expect(nearestOnBoundary({ x: 1, y: 1 }, [])).toBeNull();
  });
  it('cạnh xiên: điểm chiếu vuông góc', () => {
    const tri = [{ x: 0, y: 0 }, { x: 3000, y: 0 }, { x: 0, y: 3000 }];
    const r = nearestOnBoundary({ x: 1600, y: 1600 }, tri)!;
    expect(r.point.x).toBeCloseTo(1500, 6);
    expect(r.point.y).toBeCloseTo(1500, 6);
  });
});
