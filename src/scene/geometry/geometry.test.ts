import { describe, expect, it } from 'vitest';
import { collides, computeSnap, findFreeSpot, footprint, isPlacementValid, rectInsideRoom, rectOf } from './geometry';
import type { Placement, Room } from '../types';

const rectRoom: Room = {
  points: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }],
  height: 2700,
  openings: [],
};
const lRoom: Room = {
  points: [
    { x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 2000 },
    { x: 2000, y: 2000 }, { x: 2000, y: 4000 }, { x: 0, y: 4000 },
  ],
  height: 2700,
  openings: [],
};
const mk = (o: Partial<Placement>): Placement => ({
  id: 'a', moduleId: 'm', x: 0, y: 0, rotation: 0, width: 1000, depth: 500, height: 800,
  elevation: 0, materials: {}, ...o,
});
const opts = { grid: 50, threshold: 40 };

describe('footprint', () => {
  it('đổi chiều khi xoay 90/270', () => {
    expect(footprint(mk({ rotation: 90 }))).toEqual({ w: 500, d: 1000 });
    expect(footprint(mk({ rotation: 270 }))).toEqual({ w: 500, d: 1000 });
    expect(footprint(mk({ rotation: 180 }))).toEqual({ w: 1000, d: 500 });
    expect(footprint(mk({ rotation: -90 }))).toEqual({ w: 500, d: 1000 });
  });
});

describe('rectInsideRoom', () => {
  it('chạm tường vẫn hợp lệ, vượt tường thì không', () => {
    expect(rectInsideRoom(rectOf(mk({ x: 500, y: 250 })), rectRoom)).toBe(true);
    expect(rectInsideRoom(rectOf(mk({ x: 400, y: 250 })), rectRoom)).toBe(false);
  });
  it('phòng chữ L: không vắt qua góc lõm', () => {
    expect(rectInsideRoom({ minX: 100, minY: 2500, maxX: 900, maxY: 3500 }, lRoom)).toBe(true);
    expect(rectInsideRoom({ minX: 1000, minY: 1000, maxX: 3000, maxY: 3000 }, lRoom)).toBe(false);
    expect(rectInsideRoom({ minX: 1500, minY: 1500, maxX: 2500, maxY: 2500 }, lRoom)).toBe(false);
  });
});

describe('collides', () => {
  it('chạm mép không tính va chạm, chồng lấn thì có', () => {
    const a = mk({ id: 'a', x: 500, y: 250 });
    expect(collides(mk({ id: 'b', x: 1500, y: 250 }), [a])).toBe(false);
    expect(collides(mk({ id: 'b', x: 1400, y: 250 }), [a])).toBe(true);
  });
  it('tủ treo tường phía trên tủ sàn không va chạm', () => {
    const floor = mk({ id: 'a', x: 500, y: 250, height: 850 });
    const wall = mk({ id: 'b', x: 500, y: 250, elevation: 1400, height: 700 });
    expect(collides(wall, [floor])).toBe(false);
  });
});

describe('computeSnap', () => {
  it('hút sát tường', () => {
    const r = computeSnap(mk({ x: 530, y: 275 }), rectRoom, [], opts);
    expect(r.x).toBe(500);
    expect(r.y).toBe(250);
    expect(r.guides).toHaveLength(2);
  });
  it('hút kề cạnh module khác', () => {
    const other = mk({ id: 'o', x: 2000, y: 1500, width: 800, depth: 600 });
    const r = computeSnap(mk({ id: 's', x: 2660, y: 1500, width: 500, depth: 500 }), rectRoom, [other], opts);
    expect(r.x).toBe(2650); // mép trái 2400 = mép phải other
    expect(r.y).toBe(1500);
  });
  it('rơi về lưới khi không có gì để hút', () => {
    const r = computeSnap(mk({ x: 1737, y: 1203 }), rectRoom, [], opts);
    expect(r.x).toBe(1750);
    expect(r.y).toBe(1200);
    expect(r.guides).toHaveLength(0);
  });
});

describe('findFreeSpot', () => {
  it('trả về chỗ trống gần nhất', () => {
    const small: Room = { ...rectRoom, points: [{ x: 0, y: 0 }, { x: 2000, y: 0 }, { x: 2000, y: 1000 }, { x: 0, y: 1000 }] };
    const blocker = mk({ id: 'b', x: 500, y: 500, width: 1000, depth: 1000 });
    const item = mk({ id: 'n', x: 500, y: 500, width: 800, depth: 800 });
    const spot = findFreeSpot(item, small, [blocker]);
    expect(spot).toEqual({ x: 1400, y: 500 });
    expect(isPlacementValid({ ...item, ...spot! }, small, [blocker])).toBe(true);
  });
  it('null khi module to hơn phòng', () => {
    expect(findFreeSpot(mk({ width: 9000, x: 500, y: 500 }), rectRoom, [])).toBeNull();
  });
});

import { hitsPartition } from './geometry';
import type { Partition } from '../types';

describe('phòng xiên / bo góc', () => {
  // hình thang: cạnh trái xiên từ (1000,0) xuống (0,4000)
  const trap: Room = {
    points: [{ x: 1000, y: 0 }, { x: 6000, y: 0 }, { x: 5000, y: 4000 }, { x: 0, y: 4000 }],
    height: 2700, openings: [],
  };
  it('module nằm sát cạnh xiên: trong phòng khi cách đủ xa, ra ngoài khi đè lên cạnh', () => {
    // ở y=2000 cạnh trái nằm tại x=500
    expect(rectInsideRoom({ minX: 600, minY: 1900, maxX: 1600, maxY: 2400 }, trap)).toBe(true);
    expect(rectInsideRoom({ minX: 400, minY: 1900, maxX: 1400, maxY: 2400 }, trap)).toBe(false);
  });
  it('cạnh xiên cắt xuyên qua module dù cả bốn góc vẫn ở trong (khe hẹp)', () => {
    // phòng có khe hẹp chui từ trên xuống: đỉnh khe nằm ngoài hình chữ nhật nhưng hai cạnh khe cắt qua nó
    const slit: Room = {
      points: [{ x: 0, y: 0 }, { x: 1950, y: 0 }, { x: 2000, y: 3000 }, { x: 2050, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 4000 }, { x: 0, y: 4000 }],
      height: 2700, openings: [],
    };
    expect(rectInsideRoom({ minX: 1500, minY: 1000, maxX: 2500, maxY: 2000 }, slit)).toBe(false);
    expect(rectInsideRoom({ minX: 2500, minY: 1000, maxX: 3500, maxY: 2000 }, slit)).toBe(true);
  });
});

describe('vách ngăn', () => {
  const wall: Partition = { id: 'w', a: { x: 2000, y: 0 }, b: { x: 2000, y: 2000 }, thickness: 100 };
  const room: Room = { ...rectRoom, partitions: [wall] };

  it('module chạm vách thì không hợp lệ, sát mép vách thì hợp lệ', () => {
    expect(isPlacementValid(mk({ x: 1500, y: 500, width: 1000, depth: 500 }), room, [])).toBe(false); // x 1000..2000 -> đè nửa vách (1950..2050)
    expect(isPlacementValid(mk({ x: 1450, y: 500, width: 1000, depth: 500 }), room, [])).toBe(true); // x 950..1950 sát mặt vách
    expect(isPlacementValid(mk({ x: 1500, y: 2500, width: 1000, depth: 500 }), room, [])).toBe(true); // ở phía dưới đầu vách
  });
  it('tủ treo cao hơn vách lửng thì không chạm', () => {
    const low: Partition = { ...wall, height: 1000 };
    const r: Room = { ...rectRoom, partitions: [low] };
    expect(hitsPartition(mk({ x: 2000, y: 500, elevation: 0 }), [low], 2700)).toBe(true);
    expect(isPlacementValid(mk({ x: 2000, y: 500, elevation: 1400, height: 700 }), r, [])).toBe(true);
  });
  it('vách xiên chặn đúng phần module nó đi qua', () => {
    const diag: Partition = { id: 'd', a: { x: 0, y: 0 }, b: { x: 3000, y: 3000 }, thickness: 100 };
    expect(hitsPartition(mk({ x: 1500, y: 1500, width: 400, depth: 400 }), [diag], 2700)).toBe(true);
    expect(hitsPartition(mk({ x: 2500, y: 500, width: 400, depth: 400 }), [diag], 2700)).toBe(false);
  });
  it('module hút sát mặt vách ngăn song song trục', () => {
    const r = computeSnap(mk({ id: 's', x: 1480, y: 600, width: 1000, depth: 500 }), room, [], { grid: 50, threshold: 40 });
    expect(r.x).toBe(1450); // mép phải 1950 = mặt trái của vách
  });
});
