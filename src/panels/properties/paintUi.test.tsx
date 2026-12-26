// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Toolbar } from '../../app/layout/Toolbar';
import { useCustomModules } from '../../catalog/customModuleStore';
import { buildModule, makeModelRef } from '../../catalog/customModules';
import { findModule } from '../../catalog/useCatalog';
import { paintItemRegion, paintRoomRegion, placeModule } from '../../scene/actions';
import { emptyScene, useScene } from '../../scene/store';
import { ToastBridge } from '../../ui/ToastBridge';
import { useUi } from '../../ui/store';
import { PaintPalette } from '../../view3d/PaintPalette';
import { useModelRegions } from '../../view3d/regions';
import { PropertiesPanel } from './PropertiesPanel';

const wrap = (ui: React.ReactNode) =>
  render(<ConfigProvider locale={viVN}><AntApp>{ui}<ToastBridge /></AntApp></ConfigProvider>);
const items = () => useScene.getState().scene.items;
const room = () => useScene.getState().scene.room;

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useCustomModules.setState({ modules: [] });
  useModelRegions.setState({ byModel: {} });
  useUi.setState({ paintMode: false, paintColor: '#b88a5a', paintTool: 'brush', paintRegion: null, roomEdit: false, viewMode: 'split', alignWalls: true });
});
afterEach(cleanup);

const addAndSelect = (id: string, at: { x: number; y: number }, thr = 0) => {
  placeModule(findModule(id)!, at, thr);
  const it = items()[items().length - 1];
  useScene.getState().select(it.id);
  return it;
};

describe('nút Tô màu và bảng tô màu', () => {
  const toolbar = () => wrap(<Toolbar wide leftActive rightActive onToggleLeft={() => {}} onToggleRight={() => {}} />);

  it('bật/tắt chế độ Tô màu; chế độ chỉ-2D tự chuyển sang 2D + 3D vì tô cần 3D', () => {
    useUi.setState({ viewMode: '2d' });
    toolbar();
    const btn = screen.getByRole('button', { name: 'Tô màu' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(btn);
    expect(useUi.getState().paintMode).toBe(true);
    expect(useUi.getState().viewMode).toBe('split');
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(btn);
    expect(useUi.getState().paintMode).toBe(false);
  });

  it('chế độ 3D-only giữ nguyên; bật Tô màu thì tắt chế độ Sửa phòng và ngược lại (không tranh thao tác)', () => {
    useUi.setState({ viewMode: '3d', roomEdit: true });
    toolbar();
    fireEvent.click(screen.getByRole('button', { name: 'Tô màu' }));
    expect(useUi.getState()).toMatchObject({ paintMode: true, roomEdit: false, viewMode: '3d' });
    fireEvent.click(screen.getByRole('button', { name: 'Sửa hình phòng' }));
    expect(useUi.getState()).toMatchObject({ paintMode: false, roomEdit: true });
  });

  it('bảng tô màu: chọn màu cọ, chuyển Cọ/Tẩy, bấm Xong để thoát', () => {
    useUi.setState({ paintMode: true });
    wrap(<PaintPalette />);
    const group = screen.getByRole('group', { name: 'Bảng tô màu' });
    const brush = within(screen.getByRole('group', { name: 'Màu cọ' }));
    fireEvent.click(brush.getByRole('button', { name: 'Cọ Xanh navy' }));
    expect(useUi.getState().paintColor).toBe('#1e3a8a');
    expect(brush.getByRole('button', { name: 'Cọ Xanh navy' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(within(group).getByText('Tẩy'));
    expect(useUi.getState().paintTool).toBe('eraser');
    expect(brush.getByRole('button', { name: 'Cọ Xanh navy' }).getAttribute('aria-pressed')).toBe('false'); // đang là tẩy: không ô nào sáng
    fireEvent.click(brush.getByRole('button', { name: 'Cọ Đỏ' })); // chọn màu lại thì về cọ
    expect(useUi.getState()).toMatchObject({ paintTool: 'brush', paintColor: '#b91c1c' });

    fireEvent.click(within(group).getByRole('button', { name: 'Xong' }));
    expect(useUi.getState().paintMode).toBe(false);
  });
});

describe('tô màu theo vùng trong panel', () => {
  it('chuyển "Theo vùng": hiện 4 vùng của nội thất; chọn vùng rồi chọn màu chỉ đổi vùng đó', async () => {
    addAndSelect('sofa-3', { x: 2000, y: 1500 });
    wrap(<PropertiesPanel />);
    await screen.findByRole('group', { name: 'Bảng màu' });
    expect(screen.queryByRole('group', { name: 'Vùng tô màu' })).toBeNull(); // mặc định "Cả module"

    fireEvent.click(screen.getByText('Theo vùng'));
    const chips = within(await screen.findByRole('group', { name: 'Vùng tô màu' }));
    expect(chips.getAllByRole('button').map((b) => b.textContent)).toEqual(['Thân', 'Mặt trước', 'Mặt trên', 'Chân đế']);

    fireEvent.click(chips.getByRole('button', { name: 'Mặt trước' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Bảng màu' })).getByRole('button', { name: 'Xanh navy' }));
    await waitFor(() => expect(items()[0].paint).toEqual({ front: '#1e3a8a' }));
    expect(items()[0].color).toBeUndefined(); // không đổi màu cả module
    expect(useUi.getState().paintRegion).toBe('front');
    expect(chips.getByRole('button', { name: 'Mặt trước' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(chips.getByRole('button', { name: 'Chân đế' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Bảng màu' })).getByRole('button', { name: 'Đen' }));
    await waitFor(() => expect(items()[0].paint).toEqual({ front: '#1e3a8a', base: '#1f2937' }));
  });

  it('"Bỏ màu vùng này" và "Bỏ hết màu vùng"; "Màu mặc định" xóa sạch cả màu chung', async () => {
    const it = addAndSelect('sofa-3', { x: 2000, y: 1500 });
    paintItemRegion(it.id, 'front', '#112233');
    paintItemRegion(it.id, 'top', '#445566');
    wrap(<PropertiesPanel />);
    await screen.findByRole('group', { name: 'Vùng tô màu' }); // có sẵn màu vùng: tự vào chế độ "Theo vùng"
    const chips = within(screen.getByRole('group', { name: 'Vùng tô màu' }));

    fireEvent.click(chips.getByRole('button', { name: 'Mặt trước' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ màu vùng này' }));
    await waitFor(() => expect(items()[0].paint).toEqual({ top: '#445566' }));
    expect((screen.getByRole('button', { name: 'Bỏ màu vùng này' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ hết màu vùng' }));
    await waitFor(() => expect(items()[0].paint).toBeUndefined());
    expect((screen.getByRole('button', { name: 'Bỏ hết màu vùng' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('cửa có vùng Cánh/Khung, cửa sổ có Khung/Kính, người có Áo/Quần/Da', async () => {
    const cases: [string, { x: number; y: number }, number, string[]][] = [
      ['door-1', { x: 2000, y: 100 }, 12, ['Cánh cửa', 'Khung cửa']],
      ['win-1', { x: 2000, y: 100 }, 12, ['Khung', 'Kính']],
      ['person-m', { x: 2000, y: 1500 }, 0, ['Áo', 'Quần', 'Da']],
    ];
    for (const [id, at, thr, expected] of cases) {
      useScene.getState().load(emptyScene());
      addAndSelect(id, at, thr);
      const view = wrap(<PropertiesPanel />);
      fireEvent.click(await screen.findByText('Theo vùng'));
      const chips = within(await screen.findByRole('group', { name: 'Vùng tô màu' }));
      expect(chips.getAllByRole('button').map((b) => b.textContent)).toEqual(expected);
      view.unmount();
    }
  });

  it('mô hình GLB: vùng là tên vật liệu, chỉ hiện sau khi 3D tải xong mô hình', async () => {
    const ref = makeModelRef('custom-glb00002');
    const m = buildModule({ name: 'Ghế GLB', category: 'X', mount: 'floor', width: 600, depth: 600, height: 900, elevation: 0, price: 1, model: ref }, 'custom-glb00002');
    if (!m.ok) throw new Error(m.error);
    useCustomModules.setState({ modules: [m.module] });
    placeModule(m.module, { x: 2000, y: 1500 }, 0);
    useScene.getState().select(items()[0].id);

    const view = wrap(<PropertiesPanel />);
    fireEvent.click(await screen.findByText('Theo vùng'));
    expect(await screen.findByText(/Mô hình 3D chưa tải xong/)).toBeTruthy();

    useModelRegions.getState().setRegions(ref, ['Vải', 'Gỗ chân']);
    const chips = within(await screen.findByRole('group', { name: 'Vùng tô màu' }));
    expect(chips.getAllByRole('button').map((b) => b.textContent)).toEqual(['Vải', 'Gỗ chân']);
    fireEvent.click(chips.getByRole('button', { name: 'Gỗ chân' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Bảng màu' })).getByRole('button', { name: 'Gỗ óc chó' }));
    await waitFor(() => expect(items()[0].paint).toEqual({ 'Gỗ chân': '#6b4a2f' }));
    view.unmount();
  });

  it('đổi màu "Cả module" sau khi tô vùng thì xóa màu từng vùng (đúng như mô tả)', async () => {
    const it = addAndSelect('sofa-3', { x: 2000, y: 1500 });
    paintItemRegion(it.id, 'front', '#112233');
    wrap(<PropertiesPanel />);
    fireEvent.click(await screen.findByText('Cả module'));
    fireEvent.click(within(screen.getByRole('group', { name: 'Bảng màu' })).getByRole('button', { name: 'Gỗ sồi' }));
    await waitFor(() => expect(items()[0]).toMatchObject({ color: '#b88a5a', paint: undefined }));
  });
});

describe('màu sàn và tường trong panel', () => {
  it('nút "Mặc định" khóa khi chưa tô; sau khi tô sàn/tường thì mở khóa và bấm để xóa', async () => {
    wrap(<PropertiesPanel />);
    const floorReset = (await screen.findByRole('button', { name: 'Sàn: màu mặc định' })) as HTMLButtonElement;
    const wallReset = screen.getByRole('button', { name: 'Tường: màu mặc định' }) as HTMLButtonElement;
    expect(floorReset.disabled).toBe(true);
    expect(wallReset.disabled).toBe(true);

    paintRoomRegion({ kind: 'floor' }, '#d6b48a');
    paintRoomRegion({ kind: 'wall', index: 1 }, '#112233'); // tô riêng một tường cũng làm nút Tường sáng lên
    await waitFor(() => expect(floorReset.disabled).toBe(false));
    expect(wallReset.disabled).toBe(false);

    fireEvent.click(floorReset);
    fireEvent.click(wallReset);
    await waitFor(() => expect(room().paint).toBeUndefined());
  });
});
