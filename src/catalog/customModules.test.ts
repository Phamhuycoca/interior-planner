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
