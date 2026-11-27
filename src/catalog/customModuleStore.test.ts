import { beforeEach, describe, expect, it } from 'vitest';
import { useCustomModules } from './customModuleStore';
import { buildModule, MAX_CUSTOM, serializeModules } from './customModules';
import { builtinModules, findModule } from './useCatalog';

const make = (name: string, id?: string) => {
  const r = buildModule({ name, category: 'Test', mount: 'floor', width: 600, depth: 400, height: 800, elevation: 0, price: 1 }, id);
  if (!r.ok) throw new Error(r.error);
  return r.module;
};

beforeEach(() => useCustomModules.setState({ modules: [] }));

describe('useCustomModules', () => {
  it('thêm, sửa, xóa; chặn khi đủ số lượng', () => {
    const { add, update, remove } = useCustomModules.getState();
    const m = make('A', 'custom-aaaa1111');
    expect(add(m)).toBe(true);
    update({ ...m, name: 'A2' });
    expect(useCustomModules.getState().modules[0].name).toBe('A2');
    remove(m.id);
    expect(useCustomModules.getState().modules).toHaveLength(0);
    for (let i = 0; i < MAX_CUSTOM; i++) add(make(`m${i}`));
    expect(add(make('thừa'))).toBe(false);
  });

  it('nhập file: gộp theo id (trùng thì ghi đè), không vượt giới hạn', () => {
    const { add, importFrom } = useCustomModules.getState();
    add(make('Cũ', 'custom-same0001'));
    const file = JSON.parse(serializeModules([make('Mới', 'custom-same0001'), make('Thêm', 'custom-new00002')]));
    expect(importFrom(file)).toBe(2);
    const list = useCustomModules.getState().modules;
    expect(list.map((m) => m.name).sort()).toEqual(['Mới', 'Thêm']);
  });
});

describe('findModule', () => {
  it('tìm được cả module có sẵn lẫn module tự thêm', () => {
    useCustomModules.getState().add(make('Tự thêm', 'custom-find0001'));
    expect(findModule(builtinModules[0].id)?.id).toBe(builtinModules[0].id);
    expect(findModule('custom-find0001')?.name).toBe('Tự thêm');
    expect(findModule('khong-co')).toBeUndefined();
  });
});
