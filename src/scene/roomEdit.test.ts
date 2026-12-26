import { beforeEach, describe, expect, it } from 'vitest';
import {
  addPartition, applyRoomLayout, applyRoomTemplate, applyUserTemplate, commitOutline, convertToPoly,
  createPlacement, insertOutlineVertex, placeModule, removeOutlineVertex, removePartition,
  setOutlineEdgeLength, setOutlineVertex, setPartitionLength, updatePartition,
} from './actions';
import { isPlacementValid } from './geometry/geometry';
import { isSimplePolygon } from './geometry/polygon';
import { ROOM_TEMPLATES } from '../templates/roomTemplates';
import { emptyScene, useScene } from './store';
import type { CatalogModule } from './types';
import { useUi } from '../ui/store';
import { makeTemplate, parseTemplates, serializeTemplates } from '../templates/userTemplates';

const box: CatalogModule = { id: 'sofa-3', name: 'Sofa', category: 'x', mount: 'floor', price: 1, size: { width: 1000, depth: 500, height: 800 } };
const room = () => useScene.getState().scene.room;
const items = () => useScene.getState().scene.items;
const undoCount = () => useScene.temporal.getState().pastStates.length;

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useUi.setState({ roomEdit: false, selVertex: null, selPartition: null });
});

describe('phòng vẽ tự do', () => {
  it('đổi sang đa giác 5 đỉnh hợp lệ: đa giác sàn và layout cập nhật, một mốc undo', () => {
    const ok = commitOutline([{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 6000, y: 2500 }, { x: 3000, y: 4500 }, { x: 0, y: 3200 }]);
    expect(ok).toBe(true);
    expect(room().layout?.kind).toBe('poly');
    expect(room().points).toHaveLength(5);
    expect(undoCount()).toBe(1);
    useScene.temporal.getState().undo();
    expect(room().layout).toMatchObject({ kind: 'rect', width: 4000 });
  });

  it('hình tự cắt bị từ chối: phòng giữ nguyên, không có mốc undo, có thông báo', () => {
    const before = room();
    const ok = commitOutline([{ x: 0, y: 0 }, { x: 4000, y: 3000 }, { x: 4000, y: 0 }, { x: 0, y: 3000 }]);
    expect(ok).toBe(false);
    expect(room()).toBe(before);
    expect(undoCount()).toBe(0);
    expect(useUi.getState().toast?.text).toMatch(/cắt nhau/);
  });

  it('bo góc: đa giác sàn có nhiều điểm hơn số đỉnh, vẫn là đa giác đơn', () => {
    commitOutline([{ x: 0, y: 0, radius: 600 }, { x: 5000, y: 0, radius: 600 }, { x: 5000, y: 3500, radius: 600 }, { x: 0, y: 3500, radius: 600 }]);
    expect(room().points.length).toBeGreaterThan(20);
    expect(isSimplePolygon(room().points)).toBe(true);
    expect(room().layout).toMatchObject({ kind: 'poly' });
  });

  it('chèn / xóa / sửa đỉnh, đổi chiều dài cạnh; từ chối xóa khi chỉ còn 3 đỉnh', () => {
    convertToPoly();
    expect(room().layout?.kind).toBe('poly');
    expect(insertOutlineVertex(0)).toBe(true); // giữa cạnh trên
    expect((room().layout as { vertices: unknown[] }).vertices).toHaveLength(5);
    expect(setOutlineVertex(1, { y: -300 })).toBe(true); // kéo đỉnh mới lên -> phòng 5 góc có mái nhọn
    expect(room().points[1]).toMatchObject({ x: 2000, y: -300 });
    expect(removeOutlineVertex(1)).toBe(true);
    expect(setOutlineEdgeLength(0, 5000)).toBe(true);
    expect(room().points[1]).toMatchObject({ x: 5000, y: 0 });
    // còn 4 đỉnh -> xóa còn 3 được, xóa tiếp thì không
    expect(removeOutlineVertex(2)).toBe(true);
    expect(removeOutlineVertex(0)).toBe(false);
  });

  it('đổi hình phòng thì nội thất bị ra ngoài được dời vào trong', () => {
    placeModule(box, { x: 3500, y: 2700 }, 0);
    commitOutline([{ x: 0, y: 0 }, { x: 3000, y: 0 }, { x: 3000, y: 3000 }, { x: 0, y: 3000 }]);
    expect(items().every((i) => isPlacementValid(i, room(), items()))).toBe(true);
  });
});

describe('vách ngăn', () => {
  it('thêm vách chia đôi phòng: nằm giữa, chạm hai tường, được chọn; undo gỡ được', () => {
    const id = addPartition()!;
    expect(id).toBeTruthy();
    const w = room().partitions![0];
    expect(w.a.y).toBe(w.b.y);
    expect([w.a.x, w.b.x].sort((p, q) => p - q)).toEqual([0, 4000]);
    expect(w.thickness).toBe(100);
    expect(useUi.getState().selPartition).toBe(id);
    useScene.temporal.getState().undo();
    expect(room().partitions).toBeUndefined();
  });

  it('nội thất đang nằm đúng chỗ đặt vách được dời đi', () => {
    placeModule(box, { x: 2000, y: 1500 }, 0); // đúng đường giữa phòng
    addPartition();
    expect(items().every((i) => isPlacementValid(i, room(), items()))).toBe(true);
    expect(undoCount()).toBeGreaterThan(0);
  });

  it('module mới không đặt được lên vách', () => {
    addPartition();
    const w = room().partitions![0];
    placeModule(box, { x: 2000, y: w.a.y }, 0);
    expect(items()).toHaveLength(1);
    expect(isPlacementValid(items()[0], room(), items())).toBe(true);
  });

  it('sửa vách: dời đầu, đổi độ dày, độ dài; từ chối khi ra ngoài phòng / quá mỏng', () => {
    const id = addPartition()!;
    expect(updatePartition(id, { thickness: 150 })).toBe(true);
    expect(room().partitions![0].thickness).toBe(150);
    expect(updatePartition(id, { b: { x: 9000, y: 1500 } })).toBe(false);
    expect(updatePartition(id, { thickness: 5 })).toBe(false);
    expect(room().partitions![0].thickness).toBe(150);
    expect(setPartitionLength(id, 2500)).toBe(true);
    const w = room().partitions![0];
    expect(Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)).toBeCloseTo(2500, 0);
  });

  it('xóa vách', () => {
    const id = addPartition()!;
    removePartition(id);
    expect(room().partitions).toBeUndefined();
    expect(useUi.getState().selPartition).toBeNull();
  });

  it('thu nhỏ phòng thì vách nằm ngoài phòng mới bị bỏ, vách còn nằm trong thì giữ', () => {
    useScene.getState().load(emptyScene());
    applyRoomLayout({ kind: 'rect', width: 8000, depth: 4000 });
    addPartition(); // vách ngang dài 8000
    const id = room().partitions![0].id;
    updatePartition(id, { a: { x: 6000, y: 2000 }, b: { x: 8000, y: 2000 } });
    applyRoomLayout({ kind: 'rect', width: 5000, depth: 4000 });
    expect(room().partitions).toBeUndefined();
  });

  it('mẫu phòng có vách: vách có id mới, nằm trong phòng, áp dụng đè lên vách cũ', () => {
    addPartition();
    const t = ROOM_TEMPLATES.find((x) => x.id === 'split2')!;
    applyRoomTemplate(t);
    expect(room().partitions).toHaveLength(1);
    expect(room().partitions![0].a).toEqual({ x: 3500, y: 0 });
    applyRoomTemplate(t);
    expect(room().partitions).toHaveLength(1); // không cộng dồn
  });
});

describe('mẫu của tôi giữ cả hình tự do và vách', () => {
  it('lưu -> xuất -> nhập -> áp dụng lại cho ra cùng phòng', () => {
    commitOutline([{ x: 0, y: 0, radius: 500 }, { x: 5000, y: 0 }, { x: 6000, y: 2500 }, { x: 3000, y: 4500 }, { x: 0, y: 3200 }]);
    addPartition();
    const saved = makeTemplate('Phòng lạ', useScene.getState().scene, false);
    const back = parseTemplates(JSON.parse(serializeTemplates([saved])));
    expect(back).toHaveLength(1);
    expect(back[0].room.layout).toEqual(saved.room.layout);
    expect(back[0].room.points).toEqual(saved.room.points);
    expect(back[0].room.partitions).toEqual(saved.room.partitions);

    useScene.getState().load(emptyScene());
    applyUserTemplate(back[0]);
    expect(room().partitions).toHaveLength(1);
    expect(room().layout?.kind).toBe('poly');
  });

  it('file nhập có vách nằm ngoài phòng hoặc hình phòng tự cắt thì phần sai bị bỏ', () => {
    const good = makeTemplate('ok', useScene.getState().scene, false);
    const bad = JSON.parse(JSON.stringify(good));
    bad.room.partitions = [{ id: 'x', a: { x: 100, y: 100 }, b: { x: 9000, y: 100 }, thickness: 100 }];
    expect(parseTemplates([bad])[0].room.partitions).toBeUndefined();

    const bowtie = JSON.parse(JSON.stringify(good));
    bowtie.room = { height: 2700, layout: { kind: 'poly', vertices: [{ x: 0, y: 0 }, { x: 4000, y: 3000 }, { x: 4000, y: 0 }, { x: 0, y: 3000 }] }, points: [] };
    expect(parseTemplates([bowtie])).toEqual([]); // layout sai và không có points dự phòng -> bỏ cả mẫu
  });
});
