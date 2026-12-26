import { beforeEach, describe, expect, it } from 'vitest';
import { createPlacement, placeModule, setItemColor, setModuleColor } from '../actions';
import { HEX_RE, isHexColor, normalizeHex, SWATCHES, tint } from './palette';
import { emptyScene, useScene } from '../store';
import { makeTemplate, parseTemplates, serializeTemplates } from '../../templates/userTemplates';
import { buildModule, parseCustomModules, serializeModules, type ModuleDraft } from '../../catalog/customModules';
import { findModule } from '../../catalog/useCatalog';
import { useUi } from '../../ui/store';

const items = () => useScene.getState().scene.items;
const undoCount = () => useScene.temporal.getState().pastStates.length;
const add = (id: string, at: { x: number; y: number }) => placeModule(findModule(id)!, at, 0);

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
});

describe('bảng màu', () => {
  it('mọi ô màu gợi ý đều là hex hợp lệ, không trùng nhau, có tên', () => {
    expect(SWATCHES.length).toBeGreaterThanOrEqual(12);
    expect(SWATCHES.every((s) => HEX_RE.test(s.hex) && s.name.length > 0)).toBe(true);
    expect(new Set(SWATCHES.map((s) => s.hex)).size).toBe(SWATCHES.length);
  });
  it('isHexColor chỉ nhận #rrggbb', () => {
    expect(isHexColor('#a1B2c3')).toBe(true);
    for (const bad of ['red', '#fff', '#12345', '#1234567', 'a1b2c3', '', null, undefined, 5, '#gggggg', 'javascript:1']) {
      expect(isHexColor(bad)).toBe(false);
    }
    expect(normalizeHex('#A1B2C3')).toBe('#a1b2c3');
  });
  it('tint trộn với trắng: 0 giữ nguyên, 1 ra trắng, 0.5 ở giữa', () => {
    expect(tint('#336699', 0)).toBe('#336699');
    expect(tint('#336699', 1)).toBe('#ffffff');
    expect(tint('#000000', 0.5)).toBe('#808080');
    expect(tint('#ffffff', 0.3)).toBe('#ffffff');
    expect(tint('#102030', 2)).toBe('#ffffff'); // kẹp trong [0,1]
  });
});

describe('đổi màu module', () => {
  it('đặt màu, chuẩn hóa chữ thường, một mốc hoàn tác, đặt lại về mặc định', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    useScene.temporal.getState().clear();
    expect(setItemColor(id, '#B88A5A')).toBe(true);
    expect(items()[0].color).toBe('#b88a5a');
    expect(undoCount()).toBe(1);
    useScene.temporal.getState().undo();
    expect(items()[0].color).toBeUndefined();
    useScene.temporal.getState().redo();
    expect(setItemColor(id, undefined)).toBe(true);
    expect(items()[0].color).toBeUndefined();
  });

  it('màu sai bị từ chối, không đổi gì, không tạo mốc hoàn tác', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    useScene.temporal.getState().clear();
    for (const bad of ['red', '#fff', 'url(x)', '<script>']) expect(setItemColor(id, bad)).toBe(false);
    expect(items()[0].color).toBeUndefined();
    expect(undoCount()).toBe(0);
    expect(useUi.getState().toast?.text).toMatch(/Màu không hợp lệ/);
  });

  it('chọn lại đúng màu đang có thì không tạo mốc hoàn tác', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    setItemColor(id, '#1e3a8a');
    useScene.temporal.getState().clear();
    expect(setItemColor(id, '#1E3A8A')).toBe(true);
    expect(undoCount()).toBe(0);
  });

  it('đổi màu không làm đổi vị trí, kích thước, góc xoay', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const before = { ...items()[0] };
    setItemColor(before.id, '#c2410c');
    const after = items()[0];
    expect({ ...after, color: undefined }).toEqual({ ...before, color: undefined });
  });

  it('áp dụng cho mọi module cùng loại: một mốc hoàn tác, module khác loại không đổi', () => {
    add('sofa-3', { x: 1200, y: 800 });
    add('sofa-3', { x: 2800, y: 2200 });
    add('coffee-table', { x: 2000, y: 1500 });
    useScene.temporal.getState().clear();
    expect(setModuleColor('sofa-3', '#1F2937')).toBe(2);
    expect(items().map((i) => i.color)).toEqual(['#1f2937', '#1f2937', undefined]);
    expect(undoCount()).toBe(1);
    useScene.temporal.getState().undo();
    expect(items().every((i) => i.color === undefined)).toBe(true);
    expect(setModuleColor('khong-co', '#1f2937')).toBe(0);
    expect(setModuleColor('sofa-3', 'blue')).toBe(0);
  });

  it('cửa và người cũng đổi màu được', () => {
    add('door-1', { x: 2000, y: 0 });
    add('person-m', { x: 2000, y: 1500 });
    for (const it of items()) expect(setItemColor(it.id, '#7c3aed')).toBe(true);
    expect(items().map((i) => i.color)).toEqual(['#7c3aed', '#7c3aed']);
  });
});

describe('màu được lưu cùng mẫu và module', () => {
  it('mẫu của tôi: lưu -> xuất -> nhập giữ màu; màu sai/lạ trong file bị bỏ', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    setItemColor(items()[0].id, '#b88a5a');
    const tpl = makeTemplate('Có màu', useScene.getState().scene, true);
    const back = parseTemplates(JSON.parse(serializeTemplates([tpl])))[0];
    expect(back.items[0].color).toBe('#b88a5a');

    const raw = JSON.parse(JSON.stringify(tpl));
    raw.items[0].color = 'expression(alert(1))';
    expect(parseTemplates([raw])[0].items[0].color).toBeUndefined();
    raw.items[0].color = '#ABCDEF';
    expect(parseTemplates([raw])[0].items[0].color).toBe('#abcdef');
  });

  it('createPlacement không tự gán màu (màu riêng chỉ có khi người dùng chọn)', () => {
    expect(createPlacement(findModule('sofa-3')!, { x: 0, y: 0 }).color).toBeUndefined();
  });

  it('module tự thêm có màu mặc định hợp lệ; xuất/nhập giữ nguyên; màu sai bị từ chối', () => {
    const draft: ModuleDraft = { name: 'Tủ sơn', category: 'X', mount: 'floor', width: 800, depth: 400, height: 1800, elevation: 0, price: 1, color: '#C2410C' };
    const r = buildModule(draft, 'custom-color001');
    expect(r).toMatchObject({ ok: true, module: { color: '#c2410c' } });
    if (!r.ok) return;
    expect(parseCustomModules(JSON.parse(serializeModules([r.module])))[0].color).toBe('#c2410c');
    expect(buildModule({ ...draft, color: 'orange' })).toMatchObject({ ok: false, error: expect.stringMatching(/Màu/) });
    expect(buildModule({ ...draft, color: undefined })).toMatchObject({ ok: true });
    const none = buildModule({ ...draft, color: undefined });
    if (none.ok) expect(none.module.color).toBeUndefined();
  });
});
