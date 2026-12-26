import { beforeEach, describe, expect, it } from 'vitest';
import {
  addPartition, applyRoomLayout, commitOutline, createPlacement, flipOpening, placeModule, removePartition,
  resizeItem, rotateSelectedBy, setItemRotation, toggleHinge, updatePartition,
} from './actions';
import { hostOf, isPlacementValid } from './geometry/geometry';
import { emptyScene, useScene } from './store';
import { findModule } from '../catalog/useCatalog';
import { makeTemplate, parseTemplates, serializeTemplates } from '../templates/userTemplates';
import { useUi } from '../ui/store';

const room = () => useScene.getState().scene.room;
const items = () => useScene.getState().scene.items;
const undoCount = () => useScene.temporal.getState().pastStates.length;
const mod = (id: string) => findModule(id)!;
const add = (id: string, at: { x: number; y: number }, threshold = 0) => placeModule(mod(id), at, threshold);

beforeEach(() => {
  useScene.getState().load(emptyScene()); // phòng 4 x 3 m
  useScene.temporal.getState().clear();
  useUi.setState({ alignWalls: true, selPartition: null });
});

describe('thư viện có cửa và người', () => {
  it('có 7 mẫu cửa và 4 mẫu người, dữ liệu đúng loại', () => {
    const doors = ['door-1', 'door-2', 'door-slide', 'door-arch', 'win-1', 'win-2', 'win-3'].map(mod);
    expect(doors.every((m) => m.kind === 'opening' && m.mount === 'wall' && m.category === 'Cửa')).toBe(true);
    expect(mod('win-1').defaultElevation).toBe(900);
    expect(mod('door-1').defaultElevation).toBe(0);
    const people = ['person-m', 'person-f', 'person-kid', 'person-sit'].map(mod);
    expect(people.every((m) => m.kind === 'person' && m.category === 'Người' && m.person)).toBe(true);
  });

  it('createPlacement: cửa 1 cánh có bản lề, cửa 2 cánh có vùng quét kép, cửa trượt/cửa sổ/lối đi không có cánh', () => {
    expect(createPlacement(mod('door-1'), { x: 0, y: 0 })).toMatchObject({ kind: 'opening', swing: 'single', hinge: 'left', elevation: 0 });
    expect(createPlacement(mod('door-2'), { x: 0, y: 0 })).toMatchObject({ kind: 'opening', swing: 'double' });
    for (const id of ['door-slide', 'door-arch', 'win-1']) {
      const p = createPlacement(mod(id), { x: 0, y: 0 });
      expect(p.kind).toBe('opening');
      expect(p.swing).toBeUndefined();
    }
    expect(createPlacement(mod('win-1'), { x: 0, y: 0 }).elevation).toBe(900);
    expect(createPlacement(mod('person-m'), { x: 0, y: 0 }).kind).toBe('person');
    expect(createPlacement(mod('sofa-3'), { x: 0, y: 0 }).kind).toBeUndefined();
  });
});

describe('đặt cửa', () => {
  it('thả gần tường: nằm trên tường, mặt trước quay vào phòng, hợp lệ', () => {
    expect(add('door-1', { x: 1200, y: 100 }, 12)).toBe(true);
    const d = items()[0];
    expect(d).toMatchObject({ x: 1200, y: 0, rotation: 0 });
    expect(isPlacementValid(d, room(), items())).toBe(true);
    expect(hostOf(d, room())?.wall.id).toBe('e0');
  });

  it('thả gần tường dưới và tường trái: tự xoay đúng hướng vào trong', () => {
    add('door-1', { x: 2000, y: 2900 }, 12);
    add('win-1', { x: 80, y: 1500 }, 12);
    expect(items()[0]).toMatchObject({ y: 3000, rotation: 180 });
    expect(items()[1]).toMatchObject({ x: 0, rotation: 270, elevation: 900 });
  });

  it('nhấp để thêm (không có vị trí thả): tự tìm tường còn chỗ', () => {
    expect(add('door-1', { x: 2000, y: 1500 })).toBe(true);
    const d = items()[0];
    expect(isPlacementValid(d, room(), items())).toBe(true);
    // tâm phòng cách tường trên/dưới 1500; tường trái/phải 2000 -> chọn tường gần nhất
    expect([0, 3000]).toContain(d.y);
  });

  it('thêm nhiều cửa: không chồng lên nhau, mỗi cửa đều hợp lệ', () => {
    for (let i = 0; i < 6; i++) add('door-1', { x: 2000, y: 1500 });
    expect(items()).toHaveLength(6);
    expect(items().every((d) => isPlacementValid(d, room(), items()))).toBe(true);
  });

  it('hết chỗ trên tường thì báo và không thêm', () => {
    applyRoomLayout({ kind: 'rect', width: 1500, depth: 1500 });
    expect(add('door-2', { x: 700, y: 700 })).toBe(false); // cửa 1600 rộng hơn mọi bức tường
    expect(items()).toHaveLength(0);
    expect(useUi.getState().toast?.text).toMatch(/Không còn chỗ trên tường/);
  });

  it('đặt đồ chắn lối mở cánh bị từ chối; cửa mới né đồ đạc đã có', () => {
    add('sofa-3', { x: 2000, y: 400 }); // sofa 2200 x 950 sát tường trên
    add('door-1', { x: 2000, y: 100 }, 12);
    const d = items().find((i) => i.kind === 'opening')!;
    expect(isPlacementValid(d, room(), items())).toBe(true);
    expect(d.y !== 0 || Math.abs(d.x - 2000) > 1000).toBe(true); // không đặt chồng lên vùng sofa chắn
  });
});

describe('thao tác với cửa', () => {
  it('lật mặt: cánh mở ra ngoài, một mốc hoàn tác; R trên cửa = lật; không cho xoay tự do', () => {
    add('door-1', { x: 1200, y: 100 }, 12);
    const id = items()[0].id;
    useScene.getState().select(id);
    useScene.temporal.getState().clear();
    expect(flipOpening(id)).toBe(true);
    expect(items()[0]).toMatchObject({ rotation: 180, flip: true });
    expect(undoCount()).toBe(1);
    rotateSelectedBy(90); // phím R
    expect(items()[0]).toMatchObject({ rotation: 0 });
    expect(items()[0].flip).toBeUndefined();
    expect(setItemRotation(id, 30)).toBe(false);
    expect(items()[0].rotation).toBe(0);
  });

  it('đổi bản lề chỉ với cửa 1 cánh; bị chặn nếu cánh chạm đồ đạc', () => {
    add('door-1', { x: 1200, y: 100 }, 12);
    add('door-2', { x: 3000, y: 100 }, 12);
    const [d1, d2] = items();
    expect(toggleHinge(d1.id)).toBe(true);
    expect(items()[0].hinge).toBe('right');
    expect(toggleHinge(d2.id)).toBe(false);
    // đặt vật nhỏ ngay vùng quét khi bản lề phải, rồi đổi lại bản lề trái -> vùng quét mới chạm vật
    useScene.getState().addItem({ ...createPlacement(mod('coffee-table'), { x: 800, y: 700 }), width: 100, depth: 100, height: 400, id: 'blocker' });
    expect(isPlacementValid(items().find((i) => i.id === 'blocker')!, room(), items())).toBe(true);
    expect(toggleHinge(d1.id)).toBe(false);
    expect(useUi.getState().toast?.text).toMatch(/chạm đồ đạc/);
  });

  it('đổi chiều rộng cửa: giữ trên tường, từ chối nếu không còn chỗ; sửa độ cao/bệ cửa sổ trong giới hạn trần', () => {
    add('win-1', { x: 2000, y: 100 }, 12);
    const id = items()[0].id;
    expect(resizeItem(id, { width: 2000 })).toBe(true);
    expect(isPlacementValid(items()[0], room(), items())).toBe(true);
    expect(items()[0].width).toBe(2000);
    expect(resizeItem(id, { elevation: 2000 })).toBe(false); // 2000 + 1200 > 2700
    expect(resizeItem(id, { elevation: 1000 })).toBe(true);
    expect(resizeItem(id, { width: 5000 })).toBe(false);
  });
});

describe('cửa đi theo tường', () => {
  it('đổi kích thước phòng: cửa bám theo tường mới, vẫn hợp lệ', () => {
    add('door-1', { x: 3000, y: 100 }, 12);
    add('win-2', { x: 3900, y: 1500 }, 12);
    applyRoomLayout({ kind: 'rect', width: 6000, depth: 4000 });
    expect(items().every((i) => isPlacementValid(i, room(), items()))).toBe(true);
    const walls = items().map((i) => hostOf(i, room())?.wall.id);
    expect(walls.every(Boolean)).toBe(true);
  });

  it('sửa hình phòng (kéo đỉnh): cửa vẫn nằm trên tường', () => {
    add('door-1', { x: 1500, y: 100 }, 12);
    commitOutline([{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 5500, y: 3000 }, { x: 0, y: 3000 }]);
    expect(items().every((i) => isPlacementValid(i, room(), items()))).toBe(true);
  });

  it('cửa trên vách ngăn đi theo vách khi dời đầu vách, giữ phía mở cánh', () => {
    const pid = addPartition()!;
    const w0 = room().partitions!.find((p) => p.id === pid)!;
    const midY = w0.a.y;
    add('door-1', { x: 2000, y: midY + 80 }, 12); // phía dưới vách ngang
    const before = items()[0];
    const sideBefore = before.rotation;
    expect(hostOf(before, room())?.wall.id).toBe(`p${pid}`);

    updatePartition(pid, { a: { x: w0.a.x, y: midY - 300 }, b: { x: w0.b.x, y: midY - 300 } }); // dời vách lên 300
    const after = items()[0];
    expect(hostOf(after, room())?.wall.id).toBe(`p${pid}`);
    expect(Math.abs(after.y - (midY - 300))).toBeLessThanOrEqual(1);
    expect(after.rotation).toBe(sideBefore);
    expect(isPlacementValid(after, room(), items())).toBe(true);
  });

  it('xóa vách ngăn thì xóa cửa trên vách đó, không để cửa nhảy sang tường khác', () => {
    const pid = addPartition()!;
    const midY = room().partitions![0].a.y;
    add('door-1', { x: 2000, y: midY + 80 }, 12);
    add('door-1', { x: 1000, y: 100 }, 12); // cửa trên tường phòng
    expect(items()).toHaveLength(2);
    removePartition(pid);
    expect(items()).toHaveLength(1);
    expect(hostOf(items()[0], room())?.wall.id).toBe('e0');
  });
});

describe('người', () => {
  it('đặt người trong phòng, ngồi lên sofa được, không bị chặn bởi cửa/đồ đạc', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    add('person-sit', { x: 2000, y: 1500 });
    expect(items()).toHaveLength(2);
    expect(items()[1].kind).toBe('person');
    expect(items().every((i) => isPlacementValid(i, room(), items()))).toBe(true);
  });

  it('người xoay tự do (hướng nhìn) còn cửa thì không', () => {
    add('person-m', { x: 2000, y: 1500 });
    const id = items()[0].id;
    expect(setItemRotation(id, 40)).toBe(true);
    expect(items()[0].rotation).toBe(40);
  });
});

describe('mẫu của tôi giữ cửa và người', () => {
  it('lưu -> xuất -> nhập: giữ loại, hướng cánh, bản lề, lật mặt; áp dụng lại ra đúng', () => {
    add('door-1', { x: 1200, y: 100 }, 12);
    flipOpening(items()[0].id);
    toggleHinge(items()[0].id);
    add('person-f', { x: 2500, y: 1800 });
    const tpl = makeTemplate('Có cửa', useScene.getState().scene, true);
    const back = parseTemplates(JSON.parse(serializeTemplates([tpl])))[0];
    expect(back.items).toEqual(tpl.items);
    expect(back.items[0]).toMatchObject({ kind: 'opening', swing: 'single', hinge: 'right', flip: true });
    expect(back.items[1].kind).toBe('person');
  });

  it('file nhập có thuộc tính lạ/sai thì bị bỏ, không làm hỏng module', () => {
    add('door-1', { x: 1200, y: 100 }, 12);
    const tpl = makeTemplate('x', useScene.getState().scene, true);
    const raw = JSON.parse(JSON.stringify(tpl));
    Object.assign(raw.items[0], { kind: 'admin', swing: 'triple', hinge: 'up', flip: 'yes' });
    const it = parseTemplates([raw])[0].items[0];
    expect(it.kind).toBeUndefined();
    expect(it.swing).toBeUndefined();
    expect(it.hinge).toBeUndefined();
    expect(it.flip).toBeUndefined();
  });
});
