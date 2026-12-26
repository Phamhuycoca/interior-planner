import { describe, expect, it } from 'vitest';
import {
  collides, computeSnap, findFreeSpot, findOpeningSpot, hitsDoorSwing, hostOf, isOpeningValid, isPlacementValid,
  openingWalls, snapOpening, swingPolys,
} from './geometry';
import { wallHoles, wallPieces } from './to3d';
import type { Partition, Placement, Room } from '../types';

const room: Room = { points: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }], height: 2700, openings: [] };
const withParts = (partitions: Partition[]): Room => ({ ...room, partitions });

const base = (o: Partial<Placement>): Placement => ({
  id: 'x', moduleId: 'm', x: 0, y: 0, rotation: 0, width: 1000, depth: 500, height: 800, elevation: 0, materials: {}, ...o,
});
const door = (x: number, y: number, o: Partial<Placement> = {}): Placement =>
  base({ id: 'd', moduleId: 'door', kind: 'opening', swing: 'single', width: 900, depth: 150, height: 2100, x, y, ...o });
const win = (x: number, y: number, o: Partial<Placement> = {}): Placement =>
  base({ id: 'w', moduleId: 'win', kind: 'opening', width: 1200, depth: 150, height: 1200, elevation: 900, x, y, ...o });
const person = (x: number, y: number, o: Partial<Placement> = {}): Placement =>
  base({ id: 'p', moduleId: 'man', kind: 'person', width: 500, depth: 300, height: 1750, x, y, ...o });

describe('tường có thể gắn cửa', () => {
  it('cạnh phòng hướng vào trong; vách có hai mặt; cạnh quá ngắn bị bỏ', () => {
    const walls = openingWalls(withParts([{ id: 'v', a: { x: 2000, y: 0 }, b: { x: 2000, y: 3000 }, thickness: 100 }]));
    const top = walls.find((w) => w.id === 'e0')!;
    expect(top.n.y).toBeCloseTo(1, 9);
    expect(walls.find((w) => w.id === 'pv')!.twoSided).toBe(true);
    const tiny: Room = { ...room, points: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 200 }, { x: 0, y: 3000 }] };
    expect(openingWalls(tiny).some((w) => w.len < 300)).toBe(false);
  });

  it('hostOf: tâm trên tường và mặt trước vuông góc với tường (cả hai chiều); lệch tường hoặc xoay ngang thì không', () => {
    expect(hostOf(door(2000, 0), room)).toMatchObject({ wall: { id: 'e0' }, t: 2000 });
    expect(hostOf(door(2000, 0, { rotation: 180 }), room)?.wall.id).toBe('e0'); // cánh mở ra ngoài
    expect(hostOf(door(2000, 30), room)).toBeNull();
    expect(hostOf(door(2000, 0, { rotation: 90 }), room)).toBeNull();
  });
});

describe('cửa hợp lệ', () => {
  it('nằm trên tường thì hợp lệ; lệch tường, trong phòng, hoặc xoay sai thì không', () => {
    expect(isPlacementValid(door(2000, 0), room, [])).toBe(true);
    expect(isPlacementValid(door(2000, 1500), room, [])).toBe(false);
    expect(isPlacementValid(door(2000, 0, { rotation: 45 }), room, [])).toBe(false);
  });

  it('phải nằm trọn trong một đoạn tường (không vắt qua góc)', () => {
    expect(isOpeningValid(door(450, 0), room, [])).toBe(true); // sát góc nhưng vừa khít
    expect(isOpeningValid(door(300, 0), room, [])).toBe(false);
    expect(isOpeningValid(door(3700, 0), room, [])).toBe(false);
  });

  it('hai cửa không chồng nhau, nhưng đứng sát nhau thì được', () => {
    const a = door(2000, 0, { id: 'a' });
    expect(isOpeningValid(door(2500, 0, { id: 'b' }), room, [a])).toBe(false);
    expect(isOpeningValid(door(2900, 0, { id: 'b' }), room, [a])).toBe(true);
    expect(isOpeningValid(door(2000, 3000, { id: 'b', rotation: 180 }), room, [a])).toBe(true); // tường khác
  });

  it('không vượt trần phòng; cửa sổ có bệ', () => {
    expect(isOpeningValid(door(2000, 0, { height: 2800 }), room, [])).toBe(false);
    expect(isOpeningValid(win(2000, 0), room, [])).toBe(true); // 900 + 1200 = 2100 <= 2700
    expect(isOpeningValid(win(2000, 0, { elevation: 1800 }), room, [])).toBe(false); // 1800 + 1200 > 2700
    expect(isOpeningValid(win(2000, 0, { elevation: -10 }), room, [])).toBe(false);
  });

  it('gắn được lên vách ngăn, ở cả hai mặt', () => {
    const r = withParts([{ id: 'v', a: { x: 2000, y: 0 }, b: { x: 2000, y: 3000 }, thickness: 100 }]);
    expect(isPlacementValid(door(2000, 1500, { rotation: 90 }), r, [])).toBe(true);
    expect(isPlacementValid(door(2000, 1500, { rotation: 270 }), r, [])).toBe(true);
    expect(isPlacementValid(door(2000, 1500, { rotation: 0 }), r, [])).toBe(false); // mặt trước dọc theo vách
  });
});

describe('vùng quét cánh cửa', () => {
  it('cửa 1 cánh: vùng quạt bán kính bằng chiều rộng, bản lề trái/phải khác nhau; cửa trượt/cửa sổ không có vùng quét', () => {
    expect(swingPolys(door(2000, 0))).toHaveLength(1);
    expect(swingPolys(door(2000, 0, { swing: 'double' }))).toHaveLength(2);
    expect(swingPolys(win(2000, 0))).toHaveLength(0);
    expect(swingPolys(door(2000, 0, { swing: undefined }))).toHaveLength(0);
  });

  it('đồ đạc chắn cánh cửa thì không hợp lệ; đặt cạnh thì được; bản lề đổi phía thì vùng quét đổi phía', () => {
    const left = door(2000, 0, { hinge: 'left' });
    const right = door(2000, 0, { hinge: 'right' });
    const small = base({ id: 's', x: 1650, y: 700, width: 100, depth: 100 }); // gần phía bản lề trái
    expect(hitsDoorSwing(small, [left])).toBe(true);
    expect(isPlacementValid(small, room, [left])).toBe(false);
    expect(hitsDoorSwing(small, [right])).toBe(false);
    expect(isPlacementValid(small, room, [right])).toBe(true);
    expect(isPlacementValid(base({ id: 's', x: 3500, y: 1500 }), room, [left])).toBe(true);
  });

  it('cửa không thể đặt vào chỗ đã có đồ chắn lối mở cánh (và ngược lại)', () => {
    const sofa = base({ id: 's', x: 2000, y: 400, width: 1000, depth: 400 });
    expect(isPlacementValid(door(2000, 0, { hinge: 'left' }), room, [sofa])).toBe(false);
    expect(isPlacementValid(win(2000, 0), room, [sofa])).toBe(true); // cửa sổ không có cánh quét: tủ đặt dưới được
  });

  it('đồ treo tường cao hơn đỉnh cửa không chắn', () => {
    const high = base({ id: 'h', x: 1800, y: 300, width: 400, depth: 300, elevation: 2200, height: 400 });
    expect(hitsDoorSwing(high, [door(2000, 0)])).toBe(false);
  });
});

describe('người', () => {
  it('chỉ cần đứng trong phòng: ra ngoài hoặc chạm vách thì không hợp lệ', () => {
    expect(isPlacementValid(person(2000, 1500), room, [])).toBe(true);
    expect(isPlacementValid(person(-500, 1500), room, [])).toBe(false);
    const r = withParts([{ id: 'v', a: { x: 2000, y: 0 }, b: { x: 2000, y: 3000 }, thickness: 100 }]);
    expect(isPlacementValid(person(2000, 1500), r, [])).toBe(false);
  });

  it('không va chạm với nội thất (có thể ngồi lên ghế) và nội thất cũng không bị người chặn', () => {
    const sofa = base({ id: 's', x: 2000, y: 1500 });
    const sitting = person(2000, 1500, { id: 'q' });
    expect(collides(sitting, [sofa])).toBe(false);
    expect(collides(sofa, [sitting])).toBe(false);
    expect(isPlacementValid(sitting, room, [sofa])).toBe(true);
    expect(isPlacementValid(sofa, room, [sitting])).toBe(true);
  });

  it('kéo người: không bị hút/xoay theo tường', () => {
    const r = computeSnap(person(30, 20), room, [], { grid: 50, threshold: 100 });
    expect([r.x, r.y, r.rotation]).toEqual([30, 20, 0]);
  });
});

describe('hút cửa vào tường', () => {
  const at = (x: number, y: number, o: Partial<Placement> = {}) => snapOpening(door(x, y, o), room, 300);
  it('đặt tâm lên đường tường, mặt trước quay vào trong phòng, ở mọi tường', () => {
    expect(at(2000, 120)).toMatchObject({ x: 2000, y: 0, rotation: 0 });
    expect(at(2000, 2900)).toMatchObject({ x: 2000, y: 3000, rotation: 180 });
    expect(at(100, 1500)).toMatchObject({ x: 0, y: 1500, rotation: 270 });
    expect(at(3900, 1500)).toMatchObject({ x: 4000, y: 1500, rotation: 90 });
  });
  it('kẹp trong đoạn tường để không vắt qua góc; xa tường quá tầm thì null', () => {
    expect(at(100, 20)).toMatchObject({ x: 450, y: 0 });
    expect(snapOpening(door(2000, 1500), room, 300)).toBeNull();
  });
  it('"flip" cho cánh mở ra ngoài', () => {
    expect(at(2000, 100, { flip: true })).toMatchObject({ y: 0, rotation: 180 });
  });
  it('vách ngăn: mặt trước hướng về phía con trỏ', () => {
    const r = withParts([{ id: 'v', a: { x: 2000, y: 0 }, b: { x: 2000, y: 3000 }, thickness: 100 }]);
    expect(snapOpening(door(2060, 1500), r, 300)).toMatchObject({ x: 2000, y: 1500, rotation: 270 });
    expect(snapOpening(door(1940, 1500), r, 300)).toMatchObject({ x: 2000, y: 1500, rotation: 90 });
  });
  it('computeSnap dùng đúng cơ chế này cho cửa', () => {
    const r = computeSnap(door(2000, 150), room, [], { grid: 50, threshold: 12 });
    expect([r.x, r.y, r.rotation]).toEqual([2000, 0, 0]);
  });
});

describe('tìm chỗ trên tường', () => {
  it('chỗ gần nhất đã có cửa khác thì trượt dọc tường tới chỗ trống', () => {
    const a = door(2000, 0, { id: 'a' });
    const spot = findOpeningSpot(door(2000, 100, { id: 'b' }), room, [a])!;
    expect(spot).not.toBeNull();
    expect(isPlacementValid(door(spot.x, spot.y, { id: 'b', rotation: spot.rotation }), room, [a])).toBe(true);
    expect(Math.abs(spot.x - 2000)).toBeGreaterThanOrEqual(900);
  });
  it('đồ chắn cánh cửa ở chỗ đó thì dời sang chỗ khác', () => {
    const sofa = base({ id: 's', x: 2000, y: 300, width: 1500, depth: 500 });
    const spot = findFreeSpot(door(2000, 0, { id: 'b' }), room, [sofa])!;
    expect(isPlacementValid(door(spot.x, spot.y, { id: 'b', rotation: spot.rotation }), room, [sofa])).toBe(true);
  });
  it('cửa rộng hơn mọi bức tường thì null', () => {
    expect(findOpeningSpot(door(2000, 0, { width: 5000 }), room, [])).toBeNull();
  });
  it('findFreeSpot với nội thất thường vẫn hoạt động như trước', () => {
    expect(findFreeSpot(base({ x: 2000, y: 1500 }), room, [])).toEqual({ x: 2000, y: 1500 });
  });
});

describe('lỗ cửa trên tường (3D)', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 4000, y: 0 };
  it('lấy đúng các cửa nằm trên đoạn tường, bỏ cửa lệch tường hoặc xoay ngang', () => {
    const holes = wallHoles([door(2000, 0), door(2000, 50, { id: 'off' }), door(1000, 0, { id: 'sideways', rotation: 90 }), base({ id: 'sofa', x: 500, y: 0 })], a, b);
    expect(holes).toEqual([{ t0: 1550, t1: 2450, z0: 0, z1: 2100 }]);
  });
  it('chia tường thành các mảnh quanh lỗ: cửa đi có thanh ngang trên, cửa sổ có phần dưới bệ', () => {
    const pieces = wallPieces(4000, 2700, [{ t0: 1550, t1: 2450, z0: 0, z1: 2100 }]);
    expect(pieces).toEqual([
      { t0: 0, t1: 1550, z0: 0, z1: 2700 },
      { t0: 1550, t1: 2450, z0: 2100, z1: 2700 },
      { t0: 2450, t1: 4000, z0: 0, z1: 2700 },
    ]);
    const win2 = wallPieces(4000, 2700, [{ t0: 1400, t1: 2600, z0: 900, z1: 2100 }]);
    expect(win2).toHaveLength(4);
    const area = win2.reduce((s, p) => s + (p.t1 - p.t0) * (p.z1 - p.z0), 0);
    expect(area).toBe(4000 * 2700 - 1200 * 1200); // đúng diện tích tường trừ lỗ
  });
  it('không có lỗ thì một mảnh đầy; lỗ vượt mép bị cắt; nhiều lỗ không chồng diện tích', () => {
    expect(wallPieces(4000, 2700, [])).toEqual([{ t0: 0, t1: 4000, z0: 0, z1: 2700 }]);
    const clipped = wallPieces(4000, 2700, [{ t0: 3500, t1: 4500, z0: 0, z1: 2100 }]);
    expect(clipped.reduce((s, p) => s + (p.t1 - p.t0) * (p.z1 - p.z0), 0)).toBe(4000 * 2700 - 500 * 2100);
    const two = wallPieces(6000, 2700, [{ t0: 3000, t1: 3900, z0: 0, z1: 2100 }, { t0: 500, t1: 1400, z0: 0, z1: 2100 }]);
    expect(two.reduce((s, p) => s + (p.t1 - p.t0) * (p.z1 - p.z0), 0)).toBe(6000 * 2700 - 2 * 900 * 2100);
  });
});
