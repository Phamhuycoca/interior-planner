import { beforeEach, describe, expect, it } from 'vitest';
import { applyRoomLayout, applyUserTemplate, createPlacement, resizeItem } from './actions';
import { isPlacementValid } from './geometry/geometry';
import { emptyScene, useScene } from './store';
import type { CatalogModule } from './types';
import { makeTemplate } from '../templates/userTemplates';
import { useCustomModules } from '../catalog/customModuleStore';
import { buildModule } from '../catalog/customModules';

const sofa: CatalogModule = {
  id: 'sofa', name: 'Sofa', category: 'x', mount: 'floor', price: 1,
  size: { width: 2000, depth: 900, height: 850 },
};
const upper: CatalogModule = {
  id: 'up', name: 'Tủ trên', category: 'x', mount: 'wall', defaultElevation: 1400, price: 1,
  size: { width: 800, depth: 350, height: 700 },
};

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
});

describe('applyRoomLayout', () => {
  it('dời module ra ngoài phòng vào trong, và chỉ tạo MỘT mốc undo', () => {
    const { addItem } = useScene.getState();
    addItem(createPlacement(sofa, { x: 3000, y: 2500 })); // gần góc dưới phải của phòng 4x3
    const before = useScene.temporal.getState().pastStates.length;

    applyRoomLayout({ kind: 'rect', width: 2500, depth: 1500 }, 2700);

    const { scene } = useScene.getState();
    expect(scene.room.layout).toEqual({ kind: 'rect', width: 2500, depth: 1500 });
    expect(scene.items.every((i) => isPlacementValid(i, scene.room, scene.items))).toBe(true);
    expect(useScene.temporal.getState().pastStates.length).toBe(before + 1);

    useScene.temporal.getState().undo();
    expect(useScene.getState().scene.room.layout).toEqual({ kind: 'rect', width: 4000, depth: 3000 });
    expect(useScene.getState().scene.items[0].x).toBe(3000);
  });

  it('module quá to cho phòng mới thì giữ nguyên (tô đỏ), không mất module', () => {
    useScene.getState().addItem(createPlacement(sofa, { x: 2000, y: 1500 }));
    applyRoomLayout({ kind: 'rect', width: 1500, depth: 1500 });
    const { scene } = useScene.getState();
    expect(scene.items).toHaveLength(1);
    expect(isPlacementValid(scene.items[0], scene.room, scene.items)).toBe(false);
  });
});

describe('resizeItem', () => {
  it('đổi dài/rộng: giữ vị trí nếu còn chỗ', () => {
    useScene.getState().addItem(createPlacement(sofa, { x: 2000, y: 1500 }));
    const id = useScene.getState().scene.items[0].id;
    expect(resizeItem(id, { width: 2400, depth: 1000 })).toBe(true);
    const it = useScene.getState().scene.items[0];
    expect([it.width, it.depth, it.x, it.y]).toEqual([2400, 1000, 2000, 1500]);
  });

  it('đổi dài làm đụng tường thì dời vào chỗ trống gần nhất', () => {
    useScene.getState().addItem(createPlacement(sofa, { x: 1000, y: 450 })); // sát góc trái-trên
    const id = useScene.getState().scene.items[0].id;
    expect(resizeItem(id, { width: 3000 })).toBe(true);
    const { scene } = useScene.getState();
    expect(isPlacementValid(scene.items[0], scene.room, scene.items)).toBe(true);
  });

  it('không cho vượt trần phòng', () => {
    useScene.getState().addItem(createPlacement(upper, { x: 1000, y: 200 }));
    const id = useScene.getState().scene.items[0].id;
    expect(resizeItem(id, { elevation: 2300 })).toBe(false); // 2300 + 700 > 2700
    expect(useScene.getState().scene.items[0].elevation).toBe(1400);
  });
});

describe('applyUserTemplate', () => {
  const real: CatalogModule = { ...sofa, id: 'sofa-3' }; // id có trong catalog mock

  it('mẫu có nội thất: thay toàn bộ, id mới, một mốc undo', () => {
    const { addItem } = useScene.getState();
    addItem(createPlacement(real, { x: 1500, y: 800 }));
    const tpl = makeTemplate('Mẫu', useScene.getState().scene, true);

    useScene.getState().load(emptyScene()); // quay về phòng trống rồi áp dụng mẫu
    useScene.temporal.getState().clear();
    applyUserTemplate(tpl);

    const { scene } = useScene.getState();
    expect(scene.items).toHaveLength(1);
    expect(scene.items[0].id).not.toBe(tpl.items[0].id);
    expect(scene.items[0].moduleId).toBe('sofa-3');
    expect(useScene.temporal.getState().pastStates.length).toBe(1);

    useScene.temporal.getState().undo();
    expect(useScene.getState().scene.items).toHaveLength(0);
  });

  it('bỏ module không còn trong catalog', () => {
    const tpl = makeTemplate('Mẫu', emptyScene(), false);
    tpl.items = [
      { ...createPlacement(real, { x: 1500, y: 800 }) },
      { ...createPlacement({ ...sofa, id: 'da-xoa' }, { x: 3000, y: 2000 }) },
    ];
    applyUserTemplate(tpl);
    expect(useScene.getState().scene.items.map((i) => i.moduleId)).toEqual(['sofa-3']);
  });

  it('mẫu chỉ có phòng: giữ nội thất hiện tại, dời vào phòng mới', () => {
    useScene.getState().addItem(createPlacement(real, { x: 3000, y: 2500 }));
    const tpl = makeTemplate('Phòng nhỏ', emptyScene(), false);
    tpl.room = { ...tpl.room, layout: { kind: 'rect', width: 2500, depth: 1500 }, points: [
      { x: 0, y: 0 }, { x: 2500, y: 0 }, { x: 2500, y: 1500 }, { x: 0, y: 1500 },
    ] };
    applyUserTemplate(tpl);
    const { scene } = useScene.getState();
    expect(scene.items).toHaveLength(1);
    expect(isPlacementValid(scene.items[0], scene.room, scene.items)).toBe(true);
  });

  it('giữ module tự thêm khi áp dụng mẫu', () => {
    const r = buildModule({ name: 'Tự thêm', category: 'T', mount: 'floor', width: 600, depth: 400, height: 800, elevation: 0, price: 1 }, 'custom-keep0001');
    if (!r.ok) throw new Error(r.error);
    useCustomModules.setState({ modules: [r.module] });
    const tpl = makeTemplate('Mẫu', emptyScene(), false);
    tpl.items = [createPlacement(r.module, { x: 1500, y: 800 })];
    applyUserTemplate(tpl);
    expect(useScene.getState().scene.items.map((i) => i.moduleId)).toEqual(['custom-keep0001']);
    useCustomModules.setState({ modules: [] });
  });
});
