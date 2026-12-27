import { beforeEach, describe, expect, it } from 'vitest';
import {
  alignSelectedToWall, commitItemTransform, commitOutline, createPlacement, placeModule, rotateSelected,
  rotateSelectedBy, setItemRotation,
} from './actions';
import { angleDiff, isPlacementValid, quadOf } from './geometry/geometry';
import { polygonArea } from './geometry/polygon';
import { emptyScene, useScene } from './store';
import type { CatalogModule } from './types';
import { useUi } from '../ui/store';

const box: CatalogModule = { id: 'sofa-3', name: 'Sofa', category: 'x', mount: 'floor', price: 1, size: { width: 1000, depth: 500, height: 800 } };
const room = () => useScene.getState().scene.room;
const items = () => useScene.getState().scene.items;
const undoCount = () => useScene.temporal.getState().pastStates.length;
const DIAG = [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 6000, y: 2000 }, { x: 6000, y: 4000 }, { x: 0, y: 4000 }];

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useUi.setState({ alignWalls: true });
});

describe('xoay góc bất kỳ', () => {
  it('đặt góc, kích thước giữ nguyên, hình thật không méo', () => {
    placeModule(box, { x: 2000, y: 1500 }, 0);
    const id = items()[0].id;
    expect(setItemRotation(id, 37.5)).toBe(true);
    const it = items()[0];
    expect(it.rotation).toBe(37.5);
    expect([it.width, it.depth]).toEqual([1000, 500]);
    expect(polygonArea(quadOf(it))).toBeCloseTo(1000 * 500, 3);
  });

  it('chuẩn hóa về [0, 360) và làm tròn 2 chữ số', () => {
    placeModule(box, { x: 2000, y: 1500 }, 0);
    const id = items()[0].id;
    setItemRotation(id, 370.456);
    expect(items()[0].rotation).toBe(10.46);
    setItemRotation(id, -45);
    expect(items()[0].rotation).toBe(315);
    setItemRotation(id, 360);
    expect(items()[0].rotation).toBe(0);
  });

  it('xoay ±15° và 90° (R / Shift+R)', () => {
    placeModule(box, { x: 2000, y: 1500 }, 0);
    useScene.getState().select(items()[0].id);
    rotateSelectedBy(-15);
    expect(items()[0].rotation).toBe(345);
    rotateSelectedBy(15);
    rotateSelected();
    expect(items()[0].rotation).toBe(90);
    rotateSelectedBy(-90);
    expect(items()[0].rotation).toBe(0);
  });

  it("'relocate' dời tới chỗ trống khi góc mới đụng tường; 'strict' từ chối và không đổi gì", () => {
    placeModule(box, { x: 500, y: 250 }, 0); // sát góc trái-trên của phòng 4x3
    const id = items()[0].id;
    const before = items()[0];
    expect(setItemRotation(id, 45, 'strict')).toBe(false);
    expect(items()[0]).toBe(before);
    expect(useUi.getState().toast?.text).toMatch(/chạm/);
    expect(setItemRotation(id, 45, 'relocate')).toBe(true);
    expect(isPlacementValid(items()[0], room(), items())).toBe(true);
    expect(items()[0].rotation).toBe(45);
  });

  it('commitItemTransform: hợp lệ thì ghi một mốc hoàn tác, sai thì từ chối', () => {
    placeModule(box, { x: 2000, y: 1500 }, 0);
    const id = items()[0].id;
    useScene.temporal.getState().clear();
    expect(commitItemTransform(id, { x: 2200, y: 1600, rotation: 30 })).toBe(true);
    expect(undoCount()).toBe(1);
    expect(commitItemTransform(id, { x: -500, y: 1600, rotation: 30 })).toBe(false); // ra ngoài phòng
    expect(items()[0]).toMatchObject({ x: 2200, y: 1600, rotation: 30 });
    useScene.temporal.getState().undo();
    expect(items()[0]).toMatchObject({ x: 2000, y: 1500, rotation: 0 });
  });
});

describe('căn theo tường xiên', () => {
  it('thả module gần tường xiên: tự xoay song song và sát tường, hợp lệ, giữ nguyên kích thước', () => {
    commitOutline(DIAG);
    placeModule(box, { x: 4650, y: 1050 }, 400);
    const it = items()[0];
    expect(angleDiff(it.rotation, 45)).toBeLessThan(0.01);
    expect(isPlacementValid(it, room(), items())).toBe(true);
    expect([it.width, it.depth, it.height]).toEqual([1000, 500, 800]);
    // mặt sau sát tường: đo khoảng cách các đỉnh tới đường xiên y = x - 4000
    const dists = quadOf(it).map((v) => (v.y - v.x + 4000) / Math.SQRT2);
    expect(Math.min(...dists)).toBeCloseTo(0, 1);
  });

  it('tắt căn tường thì thả xuống giữ nguyên góc', () => {
    commitOutline(DIAG);
    useUi.setState({ alignWalls: false });
    placeModule(box, { x: 4000, y: 1500 }, 400);
    expect(items()[0].rotation).toBe(0);
  });

  it('nút "Căn theo tường gần nhất": module cách tường < 2 m được xoay và áp sát', () => {
    commitOutline(DIAG);
    placeModule(box, { x: 3500, y: 1500 }, 0);
    useScene.getState().select(items()[0].id);
    expect(alignSelectedToWall()).toBe(true);
    const it = items()[0];
    expect(it.rotation).not.toBe(0);
    expect(isPlacementValid(it, room(), items())).toBe(true);
  });

  it('không có tường nào trong tầm thì báo, không đổi gì', () => {
    applyBigRoom();
    placeModule(box, { x: 12000, y: 8000 }, 0);
    useScene.getState().select(items()[0].id);
    const before = items()[0];
    expect(alignSelectedToWall()).toBe(false);
    expect(items()[0]).toBe(before);
    expect(useUi.getState().toast?.text).toMatch(/Không có tường/);
  });

  it('vách ngăn xiên cũng là tường để căn', () => {
    commitOutline([{ x: 0, y: 0 }, { x: 8000, y: 0 }, { x: 8000, y: 6000 }, { x: 0, y: 6000 }]);
    // thêm vách chéo bằng cách đặt thẳng vào scene (đầu vách nằm trên hai tường)
    const r = room();
    useScene.getState().setRoom({ ...r, partitions: [{ id: 'w', a: { x: 1000, y: 0 }, b: { x: 5000, y: 4000 }, thickness: 100 }] }, items());
    placeModule(box, { x: 3300, y: 1000 }, 400); // phía trên-phải của vách chéo 45°
    const it = items()[0];
    expect(((it.rotation % 90) + 90) % 90).toBeCloseTo(45, 1); // song song với vách chéo (45/135/225/315)
    expect(isPlacementValid(it, room(), items())).toBe(true);
    // sát vách: khoảng cách các đỉnh tới đường chéo y = x - 1000, trừ nửa độ dày, bằng 0
    const dists = quadOf(it).map((v) => Math.abs(v.y - v.x + 1000) / Math.SQRT2 - 50);
    expect(Math.min(...dists)).toBeCloseTo(0, 1);
  });
});

function applyBigRoom() {
  commitOutline([{ x: 0, y: 0 }, { x: 20000, y: 0 }, { x: 20000, y: 12000 }, { x: 0, y: 12000 }]);
}
