import { beforeEach, describe, expect, it } from 'vitest';
import {
  addPartition, applyRoomLayout, clearItemPaint, commitOutline, paintItemRegion, paintRoomRegion, placeModule,
  setItemColor, setModuleColor,
} from '../actions';
import { BOX_REGIONS, isRegionId, MAX_REGIONS, regionColor, regionsFor, sanitizePaint, sanitizeRoomPaint } from './paint';
import { emptyScene, useScene } from '../store';
import { makeTemplate, parseTemplates, serializeTemplates } from '../../templates/userTemplates';
import { findModule } from '../../catalog/useCatalog';
import { useUi } from '../../ui/store';

const items = () => useScene.getState().scene.items;
const room = () => useScene.getState().scene.room;
const undoCount = () => useScene.temporal.getState().pastStates.length;
const add = (id: string, at: { x: number; y: number }, thr = 0) => placeModule(findModule(id)!, at, thr);

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
});

describe('vùng tô màu', () => {
  it('tên vùng an toàn: nhận chữ có dấu/số/khoảng trắng, từ chối ký tự lạ và tên nguy hiểm', () => {
    for (const ok of ['body', 'Thân gỗ', 'Material.001', 'Vật liệu 2', 'Fabric (blue)', 'a'.repeat(40)]) expect(isRegionId(ok)).toBe(true);
    for (const bad of ['', 'a'.repeat(41), '<script>', 'a/b', '__proto__', 'constructor', 'prototype', 5, null]) expect(isRegionId(bad)).toBe(false);
  });

  it('danh sách vùng theo loại module', () => {
    const sofa = { ...items()[0], kind: undefined } as never;
    void sofa;
    add('sofa-3', { x: 2000, y: 1500 });
    add('door-1', { x: 2000, y: 0 });
    add('door-arch', { x: 1000, y: 3000 }, 12);
    add('win-1', { x: 3500, y: 0 });
    add('person-m', { x: 2000, y: 2200 });
    const names = (i: number) => regionsFor(items()[i], findModule(items()[i].moduleId)).map((r) => r.id);
    expect(names(0)).toEqual(['body', 'front', 'top', 'base']);
    expect(names(1)).toEqual(['leaf', 'frame']);
    expect(names(2)).toEqual(['frame']); // lối đi không cánh
    expect(names(3)).toEqual(['frame', 'glass']);
    expect(names(4)).toEqual(['shirt', 'pants', 'skin']);
  });

  it('module có ảnh mặt trước bỏ vùng "Mặt trước"; mô hình GLB dùng tên vật liệu làm vùng', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const it = items()[0];
    const withPhoto = { ...findModule('sofa-3')!, texture: 'data:image/jpeg;base64,AAAA' };
    expect(regionsFor(it, withPhoto).map((r) => r.id)).toEqual(['body', 'top', 'base']);
    const glb = { ...findModule('sofa-3')!, model: 'idb:custom-x0000001@a' };
    expect(regionsFor(it, glb, ['Vải', 'Gỗ chân']).map((r) => r.id)).toEqual(['Vải', 'Gỗ chân']);
    expect(regionsFor(it, glb)).toEqual([]); // chưa tải xong mô hình
    expect(BOX_REGIONS).toHaveLength(4);
  });

  it('regionColor: màu tô riêng thắng màu nền', () => {
    expect(regionColor({ paint: { front: '#112233' } }, 'front', '#ffffff')).toBe('#112233');
    expect(regionColor({ paint: { front: '#112233' } }, 'top', '#ffffff')).toBe('#ffffff');
    expect(regionColor({}, 'top', '#ffffff')).toBe('#ffffff');
  });

  it('sanitizePaint: chỉ giữ cặp hợp lệ, chuẩn hóa chữ thường, giới hạn số lượng, chặn __proto__', () => {
    expect(sanitizePaint({ body: '#ABCDEF', front: 'red', '<x>': '#112233', top: '#12345' })).toEqual({ body: '#abcdef' });
    expect(sanitizePaint('x')).toBeUndefined();
    expect(sanitizePaint([1])).toBeUndefined();
    expect(sanitizePaint({})).toBeUndefined();
    const evil = JSON.parse('{"__proto__": "#112233", "constructor": "#112233", "ok": "#112233"}');
    const clean = sanitizePaint(evil)!;
    expect(Object.keys(clean)).toEqual(['ok']);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const many = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`v${i}`, '#112233']));
    expect(Object.keys(sanitizePaint(many)!)).toHaveLength(MAX_REGIONS);
  });

  it('sanitizeRoomPaint: bỏ tường ngoài phạm vi chỉ số, màu sai', () => {
    expect(sanitizeRoomPaint({ floor: '#AABBCC', wall: 'blue', walls: { '0': '#112233', '9': '#112233', x: '#112233', '1': 'nope' } }, 4)).toEqual({
      floor: '#aabbcc',
      walls: { '0': '#112233' },
    });
    expect(sanitizeRoomPaint({}, 4)).toBeUndefined();
    expect(sanitizeRoomPaint(null, 4)).toBeUndefined();
  });
});

describe('tô màu vùng của module', () => {
  it('tô từng vùng độc lập, chuẩn hóa chữ thường, mỗi lần một mốc hoàn tác; tẩy thì xóa vùng', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    useScene.temporal.getState().clear();
    expect(paintItemRegion(id, 'front', '#B91C1C')).toBe(true);
    expect(paintItemRegion(id, 'base', '#1f2937')).toBe(true);
    expect(items()[0].paint).toEqual({ front: '#b91c1c', base: '#1f2937' });
    expect(undoCount()).toBe(2);
    expect(paintItemRegion(id, 'front', undefined)).toBe(true);
    expect(items()[0].paint).toEqual({ base: '#1f2937' });
    expect(paintItemRegion(id, 'base', undefined)).toBe(true);
    expect(items()[0].paint).toBeUndefined();
  });

  it('tô lại đúng màu đang có, hoặc tẩy vùng chưa tô: không tạo mốc hoàn tác', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    paintItemRegion(id, 'top', '#112233');
    useScene.temporal.getState().clear();
    paintItemRegion(id, 'top', '#112233');
    paintItemRegion(id, 'base', undefined);
    expect(undoCount()).toBe(0);
  });

  it('từ chối vùng/màu sai và vượt giới hạn số vùng', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    useScene.temporal.getState().clear();
    expect(paintItemRegion(id, '<b>', '#112233')).toBe(false);
    expect(paintItemRegion(id, '__proto__', '#112233')).toBe(false);
    expect(paintItemRegion(id, 'body', 'red')).toBe(false);
    expect(paintItemRegion('khong-co', 'body', '#112233')).toBe(false);
    for (let i = 0; i < MAX_REGIONS; i++) expect(paintItemRegion(id, `v${i}`, '#112233')).toBe(true);
    expect(paintItemRegion(id, 'qua-nhieu', '#112233')).toBe(false);
    expect(paintItemRegion(id, 'v0', '#445566')).toBe(true); // vùng đã có vẫn sửa được
    expect(useUi.getState().toast?.text).toBeTruthy();
  });

  it('tô vùng không đổi vị trí, kích thước, góc xoay, màu chung', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const before = { ...items()[0] };
    setItemColor(before.id, '#d6b48a');
    paintItemRegion(before.id, 'front', '#1e3a8a');
    const after = items()[0];
    expect([after.x, after.y, after.width, after.depth, after.rotation, after.color]).toEqual([before.x, before.y, before.width, before.depth, before.rotation, '#d6b48a']);
  });

  it('đổi màu cả module (hoặc cả nhóm) thì xóa màu từng vùng; "Màu mặc định" xóa sạch', () => {
    add('sofa-3', { x: 1200, y: 800 });
    add('sofa-3', { x: 2800, y: 2200 });
    const [a, b] = items();
    paintItemRegion(a.id, 'front', '#112233');
    paintItemRegion(b.id, 'top', '#445566');
    setItemColor(a.id, '#b88a5a');
    expect(items()[0]).toMatchObject({ color: '#b88a5a', paint: undefined });
    expect(items()[1].paint).toEqual({ top: '#445566' });
    setModuleColor('sofa-3', '#475569');
    expect(items().map((i) => [i.color, i.paint])).toEqual([['#475569', undefined], ['#475569', undefined]]);
    paintItemRegion(a.id, 'front', '#112233');
    setItemColor(a.id, undefined);
    expect(items()[0].color).toBeUndefined();
    expect(items()[0].paint).toBeUndefined();
  });

  it('clearItemPaint bỏ màu từng vùng nhưng giữ màu chung', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    setItemColor(id, '#b88a5a');
    paintItemRegion(id, 'front', '#112233');
    expect(clearItemPaint(id)).toBe(true);
    expect(items()[0]).toMatchObject({ color: '#b88a5a', paint: undefined });
  });

  it('cửa, cửa sổ, người cũng tô vùng được', () => {
    add('door-1', { x: 2000, y: 0 });
    add('win-1', { x: 3500, y: 0 });
    add('person-f', { x: 2000, y: 2000 });
    paintItemRegion(items()[0].id, 'leaf', '#7c3aed');
    paintItemRegion(items()[1].id, 'glass', '#22d3ee');
    paintItemRegion(items()[2].id, 'pants', '#1f2937');
    expect(items().map((i) => i.paint)).toEqual([{ leaf: '#7c3aed' }, { glass: '#22d3ee' }, { pants: '#1f2937' }]);
  });
});

describe('tô màu căn phòng', () => {
  it('sàn: tô, tẩy, một mốc hoàn tác; không động đến nội thất', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const before = items();
    useScene.temporal.getState().clear();
    expect(paintRoomRegion({ kind: 'floor' }, '#D6B48A')).toBe(true);
    expect(room().paint).toEqual({ floor: '#d6b48a' });
    expect(items()).toBe(before);
    expect(undoCount()).toBe(1);
    paintRoomRegion({ kind: 'floor' }, undefined);
    expect(room().paint).toBeUndefined();
  });

  it('từng tường theo chỉ số cạnh, mọi tường, và sơn mọi tường thì xóa màu riêng', () => {
    paintRoomRegion({ kind: 'wall', index: 1 }, '#112233');
    paintRoomRegion({ kind: 'wall', index: 3 }, '#445566');
    expect(room().paint?.walls).toEqual({ '1': '#112233', '3': '#445566' });
    paintRoomRegion({ kind: 'wall', index: 1 }, undefined);
    expect(room().paint?.walls).toEqual({ '3': '#445566' });
    paintRoomRegion({ kind: 'walls' }, '#abcdef');
    expect(room().paint).toEqual({ wall: '#abcdef' });
    expect(paintRoomRegion({ kind: 'wall', index: 9 }, '#112233')).toBe(false);
    expect(paintRoomRegion({ kind: 'wall', index: -1 }, '#112233')).toBe(false);
    expect(paintRoomRegion({ kind: 'floor' }, 'xanh')).toBe(false);
  });

  it('vách ngăn có màu riêng; màu giữ khi kéo đầu vách', () => {
    const pid = addPartition()!;
    expect(paintRoomRegion({ kind: 'partition', id: pid }, '#b91c1c')).toBe(true);
    expect(room().partitions![0].color).toBe('#b91c1c');
    expect(paintRoomRegion({ kind: 'partition', id: 'khong-co' }, '#b91c1c')).toBe(false);
  });

  it('đổi số cạnh của phòng thì bỏ màu riêng từng tường (chỉ số cũ không còn đúng), giữ sàn và tường chung', () => {
    paintRoomRegion({ kind: 'floor' }, '#aabbcc');
    paintRoomRegion({ kind: 'walls' }, '#ddeeff');
    paintRoomRegion({ kind: 'wall', index: 2 }, '#112233');
    applyRoomLayout({ kind: 'rect', width: 5000, depth: 3500 }); // vẫn 4 cạnh: giữ nguyên
    expect(room().paint?.walls).toEqual({ '2': '#112233' });
    commitOutline([{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 6000, y: 2000 }, { x: 5000, y: 3500 }, { x: 0, y: 3500 }]); // 5 cạnh
    expect(room().paint).toEqual({ floor: '#aabbcc', wall: '#ddeeff' });
  });
});

describe('lưu cùng mẫu của tôi', () => {
  it('màu từng vùng của module, sàn, tường, vách đều đi theo mẫu (lưu -> xuất -> nhập)', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    paintItemRegion(items()[0].id, 'front', '#112233');
    paintRoomRegion({ kind: 'floor' }, '#d6b48a');
    paintRoomRegion({ kind: 'wall', index: 0 }, '#334455');
    const pid = addPartition()!;
    paintRoomRegion({ kind: 'partition', id: pid }, '#b91c1c');
    const tpl = makeTemplate('Đã tô', useScene.getState().scene, true);
    const back = parseTemplates(JSON.parse(serializeTemplates([tpl])))[0];
    expect(back.items[0].paint).toEqual({ front: '#112233' });
    expect(back.room.paint).toEqual({ floor: '#d6b48a', walls: { '0': '#334455' } });
    expect(back.room.partitions![0].color).toBe('#b91c1c');
  });

  it('file nhập có màu/vùng sai thì chỉ phần sai bị bỏ', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const tpl = makeTemplate('x', useScene.getState().scene, true);
    const raw = JSON.parse(JSON.stringify(tpl));
    raw.items[0].paint = { front: '#112233', '<img>': '#445566', top: 'rgb(1,2,3)' };
    raw.room.paint = { floor: 'javascript:1', wall: '#AABBCC', walls: { '99': '#112233' } };
    const out = parseTemplates([raw])[0];
    expect(out.items[0].paint).toEqual({ front: '#112233' });
    expect(out.room.paint).toEqual({ wall: '#aabbcc' });
  });
});
