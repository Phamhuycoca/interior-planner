import { beforeEach, describe, expect, it } from 'vitest';
import { emptyScene } from '../scene/store';
import { useTemplates } from './templateStore';
import { makeTemplate, MAX_TEMPLATES, serializeTemplates } from './userTemplates';

beforeEach(() => useTemplates.setState({ templates: [] }));

describe('useTemplates', () => {
  it('thêm, xóa, và chặn khi đủ số lượng tối đa', () => {
    const { add, remove } = useTemplates.getState();
    const t = makeTemplate('A', emptyScene(), false);
    expect(add(t)).toBe(true);
    expect(useTemplates.getState().templates).toHaveLength(1);
    remove(t.id);
    expect(useTemplates.getState().templates).toHaveLength(0);

    for (let i = 0; i < MAX_TEMPLATES; i++) add(makeTemplate(`m${i}`, emptyScene(), false));
    expect(add(makeTemplate('thừa', emptyScene(), false))).toBe(false);
  });

  it('nhập file: gán id mới, bỏ mục sai, không vượt giới hạn', () => {
    const t = makeTemplate('Nhập', emptyScene(), false);
    const file = JSON.parse(serializeTemplates([t, t]));
    file.templates.push({ name: 'rác' });
    const n = useTemplates.getState().importFrom(file);
    const list = useTemplates.getState().templates;
    expect(n).toBe(2);
    expect(new Set(list.map((x) => x.id)).size).toBe(2);
    expect(list.every((x) => x.id !== t.id)).toBe(true);
  });
});
