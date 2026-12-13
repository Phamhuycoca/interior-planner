import { describe, expect, it } from 'vitest';
import { buildModule, makeModelRef, MAX_CUSTOM, modelKey, parseCustomModules, serializeModules, type ModuleDraft } from './customModules';

const TINY = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ';
const draft: ModuleDraft = {
  name: '  Tủ  giày  ', category: '', mount: 'floor', width: 800, depth: 350, height: 1100, elevation: 0, price: 2500000.4,
};

describe('buildModule', () => {
  it('chuẩn hóa tên, nhóm mặc định, làm tròn, gắn cờ custom', () => {
    const r = buildModule(draft);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.module).toMatchObject({ name: 'Tủ giày', category: 'Khác', mount: 'floor', price: 2500000, custom: true });
    expect(r.module.id).toMatch(/^custom-/);
    expect(r.module.defaultElevation).toBeUndefined();
    expect(buildModule(draft, 'custom-keepme1')).toMatchObject({ ok: true, module: { id: 'custom-keepme1' } });
  });

  it('module treo tường có độ cao mặc định, và tổng không vượt trần', () => {
    const wall = buildModule({ ...draft, mount: 'wall', height: 700, elevation: 1400 });
    expect(wall).toMatchObject({ ok: true, module: { defaultElevation: 1400 } });
    expect(buildModule({ ...draft, mount: 'wall', height: 700, elevation: 2300 }).ok).toBe(false);
  });

  it('từ chối dữ liệu sai', () => {
    expect(buildModule({ ...draft, name: '   ' })).toEqual({ ok: false, error: 'Nhập tên module' });
    expect(buildModule({ ...draft, width: 10 }).ok).toBe(false);
    expect(buildModule({ ...draft, depth: NaN }).ok).toBe(false);
    expect(buildModule({ ...draft, height: 99999 }).ok).toBe(false);
    expect(buildModule({ ...draft, price: -1 }).ok).toBe(false);
    expect(buildModule({ ...draft, texture: 'https://evil.example/x.png' }).ok).toBe(false);
    expect(buildModule({ ...draft, texture: 'data:text/html;base64,AAAA' }).ok).toBe(false);
    expect(buildModule({ ...draft, texture: TINY }).ok).toBe(true);
  });
});

describe('parseCustomModules', () => {
  it('serialize -> parse giữ nguyên', () => {
    const a = buildModule({ ...draft, texture: TINY }, 'custom-aaaa1111');
    const b = buildModule({ ...draft, name: 'Tủ trên', mount: 'wall', height: 700, elevation: 1400 }, 'custom-bbbb2222');
    if (!a.ok || !b.ok) throw new Error('build failed');
    expect(parseCustomModules(JSON.parse(serializeModules([a.module, b.module])))).toEqual([a.module, b.module]);
  });

  it('bỏ mục rác, id sai thì cấp id mới, không tin cờ/trường lạ', () => {
    const out = parseCustomModules([
      null, 3, { name: 'thiếu size' },
      { name: 'Id lạ', id: '../../etc', size: { width: 500, depth: 500, height: 500 }, mount: 'floor', price: 1, custom: false, admin: true },
      { name: 'Âm', size: { width: -5, depth: 500, height: 500 }, price: 1 },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].id).toMatch(/^custom-[A-Za-z0-9_-]{8}$/);
    expect(out[0].custom).toBe(true);
    expect(Object.keys(out[0])).not.toContain('admin');
    expect(parseCustomModules('x')).toEqual([]);
  });

  it('giới hạn số lượng', () => {
    const many = Array.from({ length: MAX_CUSTOM + 5 }, (_, i) => ({
      name: `m${i}`, size: { width: 500, depth: 500, height: 500 }, mount: 'floor', price: 0,
    }));
    expect(parseCustomModules(many)).toHaveLength(MAX_CUSTOM);
  });
});

describe('mô hình 3D', () => {
  it('ref hợp lệ, lấy lại được key; ref lạ bị từ chối', () => {
    const ref = makeModelRef('custom-chair001');
    expect(modelKey(ref)).toBe('custom-chair001');
    expect(modelKey('idb:../../x@1')).toBeNull();
    expect(modelKey('https://evil.example/a.glb')).toBeNull();
    expect(buildModule({ ...draft, model: ref }, 'custom-chair001')).toMatchObject({ ok: true, module: { model: ref } });
    expect(buildModule({ ...draft, model: 'https://evil.example/a.glb' }).ok).toBe(false);
    expect(buildModule({ ...draft, model: ref, modelRotation: 45 }).ok).toBe(false);
    expect(buildModule({ ...draft, model: ref, modelRotation: 90 })).toMatchObject({ ok: true, module: { modelRotation: 90 } });
  });

  it('xuất JSON không mang tham chiếu mô hình; localStorage thì giữ', () => {
    const ref = makeModelRef('custom-chair001');
    const r = buildModule({ ...draft, model: ref, modelRotation: 180 }, 'custom-chair001');
    if (!r.ok) throw new Error(r.error);
    const exported = JSON.parse(serializeModules([r.module]));
    expect(exported.modules[0].model).toBeUndefined();
    expect(exported.modules[0].modelRotation).toBeUndefined();
    expect(parseCustomModules(exported)[0].model).toBeUndefined(); // nhập từ file: không có mô hình
    const fromStorage = parseCustomModules([r.module], true);
    expect(fromStorage[0].model).toBe(ref);
    expect(fromStorage[0].modelRotation).toBe(180);
    expect(parseCustomModules([r.module])[0].model).toBeUndefined();
  });
});

describe('module cửa và người tự thêm', () => {
  const door: ModuleDraft = {
    name: 'Cửa phòng ngủ', category: '', mount: 'floor', width: 800, depth: 200, height: 2000, elevation: 0, price: 2000000,
    kind: 'opening', opening: { type: 'door', style: 'swing' },
  };

  it('cửa luôn gắn tường dù form chọn gì; có kiểu, dày tường và độ cao hợp lệ', () => {
    const r = buildModule(door);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.module).toMatchObject({ kind: 'opening', mount: 'wall', defaultElevation: 0, opening: { type: 'door', style: 'swing' } });
    expect(r.module.person).toBeUndefined();
  });

  it('cửa sổ có bệ cửa sổ; tổng bệ + chiều cao không vượt trần', () => {
    const win = { ...door, opening: { type: 'window' as const, style: 'sliding' as const }, height: 1200, elevation: 900 };
    expect(buildModule(win)).toMatchObject({ ok: true, module: { defaultElevation: 900 } });
    expect(buildModule({ ...win, elevation: 2000 }).ok).toBe(false);
  });

  it('từ chối kiểu không hợp lệ, cửa quá hẹp, tường quá dày/mỏng', () => {
    expect(buildModule({ ...door, opening: { type: 'door', style: 'fixed' } }).ok).toBe(false); // cửa đi không có kiểu cố định
    expect(buildModule({ ...door, opening: { type: 'window', style: 'swing' } }).ok).toBe(false);
    expect(buildModule({ ...door, opening: undefined }).ok).toBe(false);
    expect(buildModule({ ...door, width: 200 })).toMatchObject({ ok: false, error: expect.stringMatching(/tối thiểu/) });
    expect(buildModule({ ...door, depth: 20 }).ok).toBe(false);
    expect(buildModule({ ...door, depth: 900 }).ok).toBe(false);
    expect(buildModule({ ...door, kind: 'admin' as 'opening' }).ok).toBe(false);
  });

  it('người: luôn đứng sàn, chỉ nhận tư thế và màu hex hợp lệ', () => {
    const p: ModuleDraft = { name: 'Khách', category: '', mount: 'wall', width: 500, depth: 300, height: 1700, elevation: 0, price: 0, kind: 'person', person: { pose: 'sit', color: '#112233' } };
    expect(buildModule(p)).toMatchObject({ ok: true, module: { kind: 'person', mount: 'floor', person: { pose: 'sit', color: '#112233' } } });
    expect(buildModule({ ...p, person: { pose: 'sit', color: 'red' } }).ok).toBe(false);
    expect(buildModule({ ...p, person: { pose: 'fly' as 'sit', color: '#112233' } }).ok).toBe(false);
    expect(buildModule({ ...p, person: undefined }).ok).toBe(false);
  });

  it('xuất -> nhập giữ nguyên loại, kiểu cửa, tư thế và màu; thuộc tính lạ bị bỏ', () => {
    const a = buildModule(door, 'custom-door0001');
    const b = buildModule({ name: 'Khách', category: 'Người', mount: 'floor', width: 500, depth: 300, height: 1700, elevation: 0, price: 0, kind: 'person', person: { pose: 'stand', color: '#abcdef' } }, 'custom-person01');
    if (!a.ok || !b.ok) throw new Error('build failed');
    const back = parseCustomModules(JSON.parse(serializeModules([a.module, b.module])));
    expect(back).toEqual([a.module, b.module]);

    const raw = JSON.parse(serializeModules([a.module]));
    raw.modules[0].opening = { type: 'door', style: 'laser' };
    expect(parseCustomModules(raw)).toEqual([]); // kiểu sai => cả module bị bỏ vì thiếu thông tin cửa
  });
});
