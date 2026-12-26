import { beforeEach, describe, expect, it } from 'vitest';
import { placeModule } from '../actions';
import { pickAndPaint } from './paintPick';
import { emptyScene, useScene } from '../store';
import { findModule } from '../../catalog/useCatalog';
import { useCustomModules } from '../../catalog/customModuleStore';
import { buildModule } from '../../catalog/customModules';
import { makeModelRef } from '../../catalog/customModules';
import { useUi } from '../../ui/store';

const items = () => useScene.getState().scene.items;
const add = (id: string, at: { x: number; y: number }, thr = 0) => placeModule(findModule(id)!, at, thr);

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useCustomModules.setState({ modules: [] });
  useUi.setState({ paintMode: false, paintColor: '#b88a5a', paintTool: 'brush', paintRegion: null, alignWalls: true });
});

describe('bấm vào module trong 3D', () => {
  it('không ở chế độ Tô màu: chỉ chọn, không đổi màu', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    expect(pickAndPaint(id, 'front')).toBe(false);
    expect(useScene.getState().selectedId).toBe(id);
    expect(items()[0].paint).toBeUndefined();
  });

  it('chế độ Tô màu: tô đúng vùng vừa bấm bằng màu cọ, ghi nhớ vùng đang chọn', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    useUi.setState({ paintMode: true, paintColor: '#1E3A8A' });
    expect(pickAndPaint(id, 'front')).toBe(true);
    expect(items()[0].paint).toEqual({ front: '#1e3a8a' });
    expect(useUi.getState().paintRegion).toBe('front');
    useUi.setState({ paintColor: '#b91c1c' });
    pickAndPaint(id, 'base');
    expect(items()[0].paint).toEqual({ front: '#1e3a8a', base: '#b91c1c' });
  });

  it('cục tẩy xóa màu vùng vừa bấm', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const id = items()[0].id;
    useUi.setState({ paintMode: true });
    pickAndPaint(id, 'top');
    expect(items()[0].paint).toEqual({ top: '#b88a5a' });
    useUi.setState({ paintTool: 'eraser' });
    pickAndPaint(id, 'top');
    expect(items()[0].paint).toBeUndefined();
  });

  it('bấm trúng khối bao (không rõ vùng): nội thất dạng hộp tô "thân"; cửa/người/mô hình GLB thì không làm gì', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    add('door-1', { x: 2000, y: 0 });
    add('person-m', { x: 3000, y: 2000 });
    useUi.setState({ paintMode: true });
    expect(pickAndPaint(items()[0].id)).toBe(true);
    expect(items()[0].paint).toEqual({ body: '#b88a5a' });
    expect(pickAndPaint(items()[1].id)).toBe(false);
    expect(pickAndPaint(items()[2].id)).toBe(false);
    expect(items()[1].paint).toBeUndefined();

    const glb = buildModule(
      { name: 'Ghế GLB', category: 'X', mount: 'floor', width: 600, depth: 600, height: 900, elevation: 0, price: 1, model: makeModelRef('custom-glb00001') },
      'custom-glb00001',
    );
    if (!glb.ok) throw new Error(glb.error);
    useCustomModules.setState({ modules: [glb.module] });
    placeModule(glb.module, { x: 1000, y: 2000 }, 0);
    const g = items()[items().length - 1];
    expect(pickAndPaint(g.id)).toBe(false); // không biết vùng nào của mô hình
    expect(pickAndPaint(g.id, 'Vải')).toBe(true); // biết vùng (tên vật liệu) thì tô được
    expect(items()[items().length - 1].paint).toEqual({ Vải: '#b88a5a' });
  });

  it('vùng không hợp lệ (tên lạ) bị từ chối, id không tồn tại thì bỏ qua', () => {
    add('sofa-3', { x: 2000, y: 1500 });
    useUi.setState({ paintMode: true });
    expect(pickAndPaint(items()[0].id, '<script>')).toBe(false);
    expect(items()[0].paint).toBeUndefined();
    expect(pickAndPaint('khong-co', 'body')).toBe(false);
  });
});
