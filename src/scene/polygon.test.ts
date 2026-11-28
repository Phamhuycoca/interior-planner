import { describe, expect, it } from 'vitest';
import {
  convexOverlap, distToSegment, isSimplePolygon, pointInOrOnPolygon, polygonArea, segmentIntersectsRect,
  segmentsIntersect, signedArea,
} from './polygon';

const sq = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];

describe('polygon', () => {
  it('diện tích có dấu: dương khi đi theo chiều kim đồng hồ trên màn hình', () => {
    expect(signedArea(sq)).toBe(100);
    expect(signedArea([...sq].reverse())).toBe(-100);
    expect(polygonArea([...sq].reverse())).toBe(100);
  });

  it('điểm trên cạnh được tính là thuộc đa giác', () => {
    expect(pointInOrOnPolygon({ x: 5, y: 5 }, sq)).toBe(true);
    expect(pointInOrOnPolygon({ x: 10, y: 5 }, sq)).toBe(true); // trên cạnh
    expect(pointInOrOnPolygon({ x: 10.5, y: 5 }, sq, 1)).toBe(true); // trong sai số
    expect(pointInOrOnPolygon({ x: 12, y: 5 }, sq)).toBe(false);
    expect(distToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
  });

  it('giao đoạn thẳng: cắt, chạm đầu mút, song song, chồng nhau', () => {
    const o = { x: 0, y: 0 };
    expect(segmentsIntersect(o, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 })).toBe(true);
    expect(segmentsIntersect(o, { x: 10, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 })).toBe(true); // chạm đầu mút
    expect(segmentsIntersect(o, { x: 10, y: 0 }, { x: 0, y: 1 }, { x: 10, y: 1 })).toBe(false); // song song
    expect(segmentsIntersect(o, { x: 10, y: 0 }, { x: 5, y: 0 }, { x: 15, y: 0 })).toBe(true); // chồng nhau
    expect(segmentsIntersect(o, { x: 4, y: 0 }, { x: 5, y: 0 }, { x: 15, y: 0 })).toBe(false); // thẳng hàng nhưng rời nhau
  });

  it('đa giác đơn: nhận hình thường, từ chối hình nơ (tự cắt)', () => {
    expect(isSimplePolygon(sq)).toBe(true);
    expect(isSimplePolygon([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 10, y: 0 }, { x: 0, y: 10 }])).toBe(false);
    expect(isSimplePolygon([{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBe(false);
  });

  it('đoạn thẳng đi qua hình chữ nhật', () => {
    const r = { minX: 10, minY: 10, maxX: 20, maxY: 20 };
    expect(segmentIntersectsRect({ x: 0, y: 15 }, { x: 30, y: 15 }, r)).toBe(true); // xuyên ngang
    expect(segmentIntersectsRect({ x: 0, y: 0 }, { x: 9, y: 9 }, r)).toBe(false); // dừng trước
    expect(segmentIntersectsRect({ x: 12, y: 12 }, { x: 14, y: 14 }, r)).toBe(true); // nằm trọn bên trong
    expect(segmentIntersectsRect({ x: 0, y: 30 }, { x: 30, y: 0 }, r)).toBe(true); // đường chéo cắt góc
    expect(segmentIntersectsRect({ x: 0, y: 5 }, { x: 30, y: 5 }, r)).toBe(false); // chạy phía dưới
  });

  it('SAT: chồng lấn thì true, chạm mép thì false, quay nghiêng vẫn đúng', () => {
    const a = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    const shift = (dx: number) => a.map((p) => ({ x: p.x + dx, y: p.y }));
    expect(convexOverlap(a, shift(100))).toBe(false); // chạm mép
    expect(convexOverlap(a, shift(90))).toBe(true); // chồng 10
    expect(convexOverlap(a, shift(100.5))).toBe(false);
    const diamond = (cx: number) => [{ x: cx - 50, y: 50 }, { x: cx, y: 0 }, { x: cx + 50, y: 50 }, { x: cx, y: 100 }];
    expect(convexOverlap(a, diamond(180))).toBe(false); // cách xa
    expect(convexOverlap(a, diamond(130))).toBe(true); // đỉnh nhọn của hình thoi đâm vào hình vuông
    expect(convexOverlap(a, diamond(150))).toBe(false); // chỉ chạm đỉnh tại (100, 50)
  });
});
