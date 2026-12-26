import { describe, expect, it } from 'vitest';
import { alignToWall, angleDiff } from './geometry';
import type { Placement, Room } from '../types';

const mk = (o: Partial<Placement> = {}): Placement => ({
  id: 'a', moduleId: 'm', x: 0, y: 0, rotation: 0, width: 1200, depth: 500, height: 800, elevation: 0, materials: {}, ...o,
});
const rect: Room = { points: [{ x: 0, y: 0 }, { x: 6000, y: 0 }, { x: 6000, y: 4000 }, { x: 0, y: 4000 }], height: 2700, openings: [] };
const diag: Room = { points: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 6000, y: 2000 }, { x: 6000, y: 4000 }, { x: 0, y: 4000 }], height: 2700, openings: [] };
const front = (deg: number) => [-Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)]; // hướng mặt trước (+y cục bộ)

describe('chọn hướng khi căn theo tường', () => {
  it('tường thẳng: không bắt module đang đứng đúng hướng phải xoay (giữ nguyên hành vi cũ)', () => {
    // tường trên: lưng sát tường, góc 0
    expect(alignToWall(mk({ rotation: 0, x: 2000, y: 260 }), rect, 100)!.rotation).toBe(0);
    // tường trái: đang 0° (cạnh bên sát tường) thì giữ 0°, không lật lưng vào tường
    expect(alignToWall(mk({ rotation: 0, x: 610, y: 2000 }), rect, 100)!.rotation).toBe(0);
    // tường dưới: đang 0° (mặt trước sát tường) vẫn giữ nguyên thay vì quay một vòng
    expect(alignToWall(mk({ rotation: 0, x: 2000, y: 3740 }), rect, 100)!.rotation).toBe(0);
  });

  it('tường xiên phía trong phòng: ưu tiên lưng sát tường, mặt trước hướng vào phòng', () => {
    const al = alignToWall(mk({ rotation: 0, x: 4650, y: 1050 }), diag, 400)!;
    const [fx, fy] = front(al.rotation);
    // pháp tuyến hướng vào phòng của tường xiên (4000,0)->(6000,2000) là (-1, 1)/√2
    expect(fx * (-Math.SQRT1_2) + fy * Math.SQRT1_2).toBeCloseTo(1, 6);
  });

  it('tường xiên: không bao giờ chọn mặt trước sát tường khi còn hướng gần hơn', () => {
    // module đang 30°: gần với lưng sát tường (45°) nhất
    const al = alignToWall(mk({ rotation: 30, x: 4650, y: 1050 }), diag, 400)!;
    expect(angleDiff(al.rotation, 45)).toBeLessThan(0.01);
    // module đang 200°: hướng mặt trước vào tường (225°) chỉ cách 25° nhưng phải tránh; chọn cạnh bên (135°) hoặc lưng (45°)
    const al2 = alignToWall(mk({ rotation: 200, x: 4650, y: 1050 }), diag, 400)!;
    expect(angleDiff(al2.rotation, 225)).toBeGreaterThan(1);
  });

  it('ưu tiên cạnh dài sát tường hơn cạnh ngắn khi hai hướng cách góc hiện tại như nhau', () => {
    // vuông góc với tường trên: 90° và 270° cách 0° như nhau; module dài 1200 x 500
    const al = alignToWall(mk({ rotation: 90, x: 2000, y: 610 }), rect, 100)!;
    // đang quay 90°: cạnh ngắn (500) sát tường trên -> giữ 90° (ít xoay nhất), không lật
    expect(al.rotation).toBe(90);
  });
});
