import { describe, expect, it } from 'vitest';
import { emptyScene } from '../scene/store';
import { MAX_NAME, MAX_TEMPLATES, makeTemplate, parseTemplates, serializeTemplates } from './userTemplates';
import type { Placement } from '../scene/types';

const item: Placement = {
  id: 'i1', moduleId: 'sofa-3', x: 1000, y: 1000, rotation: 90, width: 2200, depth: 950, height: 850,
  elevation: 0, materials: { body: 'oak' },
};
const sceneWith = (items: Placement[]) => ({ ...emptyScene(), items });

describe('makeTemplate', () => {
  it('có/không kèm nội thất, và là bản sao độc lập', () => {
    const scene = sceneWith([item]);
    const withItems = makeTemplate('  Căn   hộ  2PN ', scene, true);
    expect(withItems.name).toBe('Căn hộ 2PN');
    expect(withItems.items).toHaveLength(1);
    expect(makeTemplate('x', scene, false).items).toEqual([]);
    withItems.items[0].x = 5;
    expect(scene.items[0].x).toBe(1000);
  });
});

describe('parseTemplates', () => {
  it('serialize -> parse giữ nguyên dữ liệu', () => {
    const t = makeTemplate('Mẫu A', sceneWith([item]), true);
    const back = parseTemplates(JSON.parse(serializeTemplates([t])));
    expect(back).toEqual([t]);
  });

  it('nhận cả mảng trần', () => {
    const t = makeTemplate('Mẫu A', emptyScene(), false);
    expect(parseTemplates([t])).toHaveLength(1);
  });

  it('bỏ dữ liệu rác nhưng không làm hỏng mục tốt', () => {
    const good = makeTemplate('Tốt', emptyScene(), false);
    const bad = [
      null, 5, 'x', {}, { name: '', room: good.room },
      { name: 'Thiếu phòng' },
      { name: 'Ít đỉnh', room: { height: 2700, points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] } },
      { name: 'NaN', room: { height: 2700, points: [{ x: 0, y: 0 }, { x: NaN, y: 0 }, { x: 5, y: 5 }] } },
    ];
    const out = parseTemplates([...bad, good]);
    expect(out.map((t) => t.name)).toEqual(['Tốt']);
    expect(parseTemplates('abc')).toEqual([]);
    expect(parseTemplates(undefined)).toEqual([]);
  });

  it('layout hợp lệ thì points được dựng lại cho khớp (không tin points trong file)', () => {
    const t = parseTemplates([{
      name: 'L',
      room: { height: 2700, layout: { kind: 'rect', width: 4000, depth: 3000 }, points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }] },
    }]);
    expect(t[0].room.points).toEqual([{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }]);
  });

  it('kẹp chiều cao, cắt tên, giới hạn số lượng', () => {
    const base = makeTemplate('x', emptyScene(), false);
    const t = parseTemplates([{ ...base, name: 'a'.repeat(200), room: { ...base.room, height: 99999 } }]);
    expect(t[0].name).toHaveLength(MAX_NAME);
    expect(t[0].room.height).toBe(6000);
    const many = Array.from({ length: MAX_TEMPLATES + 10 }, (_, i) => ({ ...base, name: `m${i}` }));
    expect(parseTemplates(many)).toHaveLength(MAX_TEMPLATES);
  });

  it('lọc module sai: kích thước âm, tọa độ vô hạn; giữ góc xoay bất kỳ (chuẩn hóa về 0–360, 2 chữ số thập phân)', () => {
    const base = makeTemplate('x', emptyScene(), false);
    const items = [
      item,
      { ...item, id: 'bad1', width: -5 },
      { ...item, id: 'bad2', x: Infinity },
      { ...item, id: 'bad3', moduleId: 7 },
      { ...item, id: 'rot', rotation: 370.456 },
      { ...item, id: 'neg', rotation: -45 },
    ];
    const out = parseTemplates([{ ...base, items }]);
    expect(out[0].items.map((i) => i.id)).toEqual(['i1', 'rot', 'neg']);
    expect(out[0].items[1].rotation).toBe(10.46);
    expect(out[0].items[2].rotation).toBe(315);
  });
});
