import { describe, expect, it } from 'vitest';
import {
  alignToWall, angleDiff, collides, computeSnap, findFreeSpot, footprint, hitsPartition, isPlacementValid,
  isRightAngle, quadInsideRoom, quadOf, rectOf, snapAngle, wallAngleBases, wallSegments,
} from './geometry';
import { bboxOf, cosSin, orientedQuad, polygonArea } from './polygon';
import type { Partition, Placement, Room } from '../types';

const mk = (o: Partial<Placement> = {}): Placement => ({
  id: 'a', moduleId: 'm', x: 0, y: 0, rotation: 0, width: 1000, depth: 500, height: 800, elevation: 0, materials: {}, ...o,
});
const room = (points: { x: number; y: number }[], partitions?: Partition[]): Room => ({ points, height: 2700, openings: [], ...(partitions ? { partitions } : {}) });
const rectRoom = room([{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }]);
// phòng có cạnh phải xiên 45°: (4000,0) -> (6000,2000), đáy dài tới x=6000
const diagRoom = room([{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 6000, y: 2000 }, { x: 6000, y: 4000 }, { x: 0, y: 4000 }]);

describe('hình chữ nhật xoay', () => {
  it('cos/sin chính xác tuyệt đối ở bội của 90°, không nhiễu', () => {
    for (const d of [0, 90, 180, 270, 360, -90, 450]) {
      const { cos, sin } = cosSin(d);
      expect(Number.isInteger(cos) && Number.isInteger(sin)).toBe(true);
    }
  });

  it('xoay không làm đổi hình: diện tích, chiều dài hai cạnh và chu vi giữ nguyên ở mọi góc', () => {
    for (const deg of [0, 17, 30, 45, 90, 123.4, 200, 359]) {
      const q = orientedQuad(100, 200, 1000, 500, deg);
      expect(polygonArea(q)).toBeCloseTo(500000, 3);
      expect(Math.hypot(q[1].x - q[0].x, q[1].y - q[0].y)).toBeCloseTo(1000, 6); // cạnh "dài"
      expect(Math.hypot(q[2].x - q[1].x, q[2].y - q[1].y)).toBeCloseTo(500, 6); // cạnh "rộng"
      const c = { x: (q[0].x + q[2].x) / 2, y: (q[0].y + q[2].y) / 2 };
      expect(c.x).toBeCloseTo(100, 6);
      expect(c.y).toBeCloseTo(200, 6);
    }
  });

  it('hộp bao: bội 90° hoán đổi chính xác, 45° ra (w+d)/√2', () => {
    expect(footprint(mk({ rotation: 90 }))).toEqual({ w: 500, d: 1000 });
    const f = footprint(mk({ rotation: 45 }));
    expect(f.w).toBeCloseTo(1500 / Math.SQRT2, 6);
    expect(f.d).toBeCloseTo(1500 / Math.SQRT2, 6);
    const bb = bboxOf(quadOf(mk({ rotation: 33 })));
    const r = rectOf(mk({ rotation: 33 }));
    expect(bb.minX).toBeCloseTo(r.minX, 6);
    expect(bb.maxY).toBeCloseTo(r.maxY, 6);
  });

  it('isRightAngle / angleDiff', () => {
    expect(isRightAngle(0) && isRightAngle(90) && isRightAngle(-270) && isRightAngle(450)).toBe(true);
    expect(isRightAngle(45)).toBe(false);
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(0, 180)).toBe(180);
  });
});

describe('va chạm và nằm trong phòng với module xoay chéo', () => {
  it('hai module chéo: sát nhau nhưng không chồng thì không va chạm, chồng nhẹ thì có', () => {
    const a = mk({ id: 'a', x: 1000, y: 1000, rotation: 45, width: 1000, depth: 1000 }); // hình thoi, nửa đường chéo ≈ 707
    const far = mk({ id: 'b', x: 1000 + 1420, y: 1000, rotation: 45, width: 1000, depth: 1000 });
    const near = mk({ id: 'c', x: 1000 + 1300, y: 1000, rotation: 45, width: 1000, depth: 1000 });
    expect(collides(far, [a])).toBe(false);
    expect(collides(near, [a])).toBe(true);
  });

  it('hộp bao chồng nhau nhưng hình thật thì không: hai hình thoi lệch góc', () => {
    const a = mk({ id: 'a', x: 0, y: 0, rotation: 45, width: 1000, depth: 1000 });
    const b = mk({ id: 'b', x: 1000, y: 1000, rotation: 45, width: 1000, depth: 1000 }); // chéo góc, hộp bao đè nhau
    expect(collides(b, [a])).toBe(false);
  });

  it('chữ nhật dài xoay 45° vào góc phòng: chạm tường thì hợp lệ, lấn ra ngoài thì không', () => {
    const long = (x: number, y: number) => mk({ x, y, rotation: 45, width: 2000, depth: 300 });
    // đủ xa các tường
    expect(isPlacementValid(long(2000, 1500), rectRoom, [])).toBe(true);
    // nửa chiều dài chiếu theo trục ≈ 1.41*… : đặt sát góc phải-dưới thì vượt tường
    expect(isPlacementValid(long(3900, 2900), rectRoom, [])).toBe(false);
    expect(quadInsideRoom(long(2000, 1500), rectRoom)).toBe(true);
  });

  it('phòng cạnh xiên: module chữ nhật song song cạnh xiên sát tường là hợp lệ, thẳng trục thì đè lên tường', () => {
    // cạnh xiên đi từ (4000,0) tới (6000,2000): phương trình y = x - 4000. Module 1000x400 song song cạnh, sát tường.
    const flush = mk({ rotation: 45, width: 1000, depth: 400, x: 5000 - 200 / Math.SQRT2 - 0.5, y: 1000 + 200 / Math.SQRT2 - 0.5 });
    expect(isPlacementValid(flush, diagRoom, [])).toBe(true);
    const axis = mk({ rotation: 0, width: 1000, depth: 400, x: 5000, y: 1000 }); // góc phải-trên của nó vượt qua cạnh xiên
    expect(isPlacementValid(axis, diagRoom, [])).toBe(false);
  });

  it('vách xiên chặn module chéo đúng phần nó đi qua', () => {
    const wall: Partition = { id: 'w', a: { x: 0, y: 0 }, b: { x: 3000, y: 3000 }, thickness: 100 };
    expect(hitsPartition(mk({ x: 1500, y: 1500, rotation: 45, width: 800, depth: 300 }), [wall], 2700)).toBe(true);
    // song song với vách, cách ra 400mm: không chạm
    const off = 400 / Math.SQRT2;
    expect(hitsPartition(mk({ x: 1500 + off, y: 1500 - off, rotation: 45, width: 800, depth: 200 }), [wall], 2700)).toBe(false);
  });

  it('findFreeSpot vẫn hoạt động với module xoay chéo', () => {
    const spot = findFreeSpot(mk({ x: -500, y: -500, rotation: 30, width: 800, depth: 400 }), rectRoom, []);
    expect(spot).not.toBeNull();
    expect(isPlacementValid(mk({ ...spot!, rotation: 30, width: 800, depth: 400 }), rectRoom, [])).toBe(true);
  });
});

describe('căn theo tường', () => {
  it('liệt kê tường: cạnh phòng hướng chỗ trống vào trong, vách hướng ra ngoài', () => {
    const segs = wallSegments(room(rectRoom.points, [{ id: 'w', a: { x: 1000, y: 1500 }, b: { x: 3000, y: 1500 }, thickness: 100 }]));
    const top = segs.find((s) => s.a.y === 0 && s.b.y === 0 && s.b.x === 4000)!;
    expect(top.n.y).toBeCloseTo(1, 9); // tường trên: chỗ trống ở phía dưới (y tăng)
    const partFaces = segs.filter((s) => s.a.y !== 0 && s.a.y !== 3000 && Math.abs(s.dir.x) === 1 && s.len === 2000);
    expect(partFaces.map((s) => Math.round(s.n.y)).sort()).toEqual([-1, 1]); // hai mặt vách hướng ngược nhau
  });

  it('gần tường xiên 45°: xoay song song và áp sát, khoảng cách tới tường = 0, kích thước không đổi', () => {
    const p = mk({ rotation: 0, width: 1200, depth: 500, x: 4650, y: 1050 });
    const al = alignToWall(p, diagRoom, 400)!;
    expect(al).not.toBeNull();
    expect(angleDiff(al.rotation, 45) % 90 === 0 || [45, 135, 225, 315].some((a) => Math.abs(al.rotation - a) < 0.01)).toBe(true);
    // đo lại khoảng cách từ các đỉnh tới đường tường xiên y = x - 4000 (chiều hướng vào phòng là y - x + 4000 >= 0)
    const q = quadOf({ ...p, x: al.x, y: al.y, rotation: al.rotation });
    const dists = q.map((v) => (v.y - v.x + 4000) / Math.SQRT2);
    expect(Math.min(...dists)).toBeCloseTo(0, 1);
    expect(polygonArea(q)).toBeCloseTo(1200 * 500, 3);
    expect(isPlacementValid({ ...p, x: al.x, y: al.y, rotation: al.rotation }, diagRoom, [])).toBe(true);
  });

  it('chọn góc song song gần góc hiện tại nhất (không xoay quá 45°)', () => {
    const near45 = alignToWall(mk({ rotation: 40, width: 1200, depth: 500, x: 4650, y: 1050 }), diagRoom, 400)!;
    expect(Math.abs(near45.rotation - 45)).toBeLessThan(1e-6);
    const near135 = alignToWall(mk({ rotation: 100, width: 1200, depth: 500, x: 4650, y: 1050 }), diagRoom, 400)!;
    expect(Math.abs(near135.rotation - 135)).toBeLessThan(1e-6);
  });

  it('xa tường hoặc không nằm dọc đoạn tường thì không căn', () => {
    expect(alignToWall(mk({ x: 2000, y: 2000 }), diagRoom, 300)).toBeNull();
    expect(alignToWall(mk({ x: 500, y: 3500 }), room([{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }]), 100)).toBeNull();
  });

  it('computeSnap: gần tường xiên thì đổi góc; bật/tắt bằng alignWalls; tường thẳng với module thẳng thì giữ cách hút cũ', () => {
    const p = mk({ rotation: 0, width: 1200, depth: 500, x: 4650, y: 1050 });
    const on = computeSnap(p, diagRoom, [], { grid: 50, threshold: 400 });
    expect(on.rotation).not.toBe(0);
    const off = computeSnap(p, diagRoom, [], { grid: 50, threshold: 400, alignWalls: false });
    expect(off.rotation).toBe(0);

    const straight = computeSnap(mk({ x: 530, y: 275 }), rectRoom, [], { grid: 50, threshold: 40 });
    expect([straight.x, straight.y, straight.rotation]).toEqual([500, 250, 0]); // như trước
  });

  it('module xoay 12° gần tường thẳng: được xoay về song song (0°) và áp sát', () => {
    const p = mk({ rotation: 12, width: 1000, depth: 400, x: 700, y: 260 });
    const r = computeSnap(p, rectRoom, [], { grid: 50, threshold: 120 });
    expect(r.rotation).toBe(0);
    expect(r.y).toBeCloseTo(200, 6); // sát tường trên (y = 0) với nửa chiều sâu 200
  });

  it('module xoay chéo giữa phòng (xa mọi tường): để tự do, không bị hút/lưới', () => {
    const p = mk({ rotation: 30, x: 1234, y: 1357 });
    const r = computeSnap(p, rectRoom, [], { grid: 50, threshold: 40 });
    expect([r.x, r.y, r.rotation]).toEqual([1234, 1357, 30]);
  });

  it('module xoay chéo không tạo đường hút cho module khác', () => {
    const tilted = mk({ id: 't', x: 2000, y: 1500, rotation: 30, width: 800, depth: 400 });
    const r = computeSnap(mk({ id: 's', x: 2020, y: 1500, width: 500, depth: 500 }), rectRoom, [tilted], { grid: 50, threshold: 40 });
    expect(r.guides.every((g) => g.value !== 2000)).toBe(true);
  });
});

describe('hút góc khi kéo tay nắm xoay', () => {
  it('bội của 15° trong dung sai; ngoài dung sai thì giữ góc tự do', () => {
    expect(snapAngle(44, [])).toBe(45);
    expect(snapAngle(47.5, [])).toBe(45);
    expect(snapAngle(52, [])).toBe(52);
    expect(snapAngle(-1, [])).toBe(0);
    expect(snapAngle(359.2, [])).toBe(0);
  });
  it('hút vào góc song song tường xiên (cả 4 hướng cách nhau 90°)', () => {
    const bases = wallAngleBases(diagRoom, { x: 5000, y: 1000 }, 1500); // tường xiên 45°
    expect(bases).toContain(45);
    expect(snapAngle(133, bases, 15, 3)).toBe(135);
    const odd = [22.5]; // góc tường lẻ
    expect(snapAngle(114, odd, 15, 3)).toBe(112.5);
  });
});
