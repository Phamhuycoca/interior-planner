// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useCustomModules } from '../../catalog/customModuleStore';
import { findModule } from '../../catalog/useCatalog';
import { placeModule } from '../../scene/actions';
import { SWATCHES } from '../../scene/paint/palette';
import { emptyScene, useScene } from '../../scene/store';
import { ToastBridge } from '../../ui/ToastBridge';
import { useUi } from '../../ui/store';
import { CatalogPanel } from '../catalog/CatalogPanel';
import { PropertiesPanel } from './PropertiesPanel';

const wrap = (ui: React.ReactNode) =>
  render(<ConfigProvider locale={viVN}><AntApp>{ui}<ToastBridge /></AntApp></ConfigProvider>);
const items = () => useScene.getState().scene.items;
const undoCount = () => useScene.temporal.getState().pastStates.length;

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useCustomModules.setState({ modules: [] });
  useUi.setState({ alignWalls: true });
});
afterEach(cleanup);

const addAndSelect = (id: string, at: { x: number; y: number }, threshold = 0) => {
  placeModule(findModule(id)!, at, threshold);
  const it = items()[items().length - 1];
  useScene.getState().select(it.id);
  return it;
};

describe('chọn màu module trong panel', () => {
  it('có bảng màu đủ các ô; chọn một ô thì module đổi màu và ô đó sáng lên', async () => {
    addAndSelect('sofa-3', { x: 2000, y: 1500 });
    wrap(<PropertiesPanel />);
    const group = await screen.findByRole('group', { name: 'Bảng màu' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons).toHaveLength(SWATCHES.length);
    expect(buttons.every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true);

    fireEvent.click(within(group).getByRole('button', { name: 'Gỗ sồi' }));
    await waitFor(() => expect(items()[0].color).toBe('#b88a5a'));
    expect(within(group).getByRole('button', { name: 'Gỗ sồi' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(group).getByRole('button', { name: 'Đen' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('"Màu mặc định" bị khóa khi chưa chọn màu riêng; bấm để quay về màu gốc', async () => {
    addAndSelect('sofa-3', { x: 2000, y: 1500 });
    wrap(<PropertiesPanel />);
    const reset = await screen.findByRole('button', { name: 'Màu mặc định' });
    expect((reset as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Xanh navy' }));
    await waitFor(() => expect((reset as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(reset);
    await waitFor(() => expect(items()[0].color).toBeUndefined());
  });

  it('đổi màu giữ nguyên vị trí và kích thước, mỗi lần chọn là một mốc hoàn tác', async () => {
    const before = addAndSelect('sofa-3', { x: 2000, y: 1500 });
    wrap(<PropertiesPanel />);
    await screen.findByRole('group', { name: 'Bảng màu' });
    useScene.temporal.getState().clear();
    fireEvent.click(screen.getByRole('button', { name: 'Đỏ' }));
    await waitFor(() => expect(items()[0].color).toBe('#b91c1c'));
    const after = items()[0];
    expect([after.x, after.y, after.width, after.depth, after.rotation]).toEqual([before.x, before.y, before.width, before.depth, before.rotation]);
    expect(undoCount()).toBe(1);
  });

  it('có nhiều module cùng loại: hiện nút áp dụng cho tất cả, một mốc hoàn tác, module khác loại không đổi', async () => {
    placeModule(findModule('sofa-3')!, { x: 1200, y: 800 }, 0);
    placeModule(findModule('coffee-table')!, { x: 2000, y: 1500 }, 0);
    addAndSelect('sofa-3', { x: 2800, y: 2200 });
    wrap(<PropertiesPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xám đậm' }));
    await waitFor(() => expect(items()[2].color).toBe('#475569'));
    useScene.temporal.getState().clear();

    fireEvent.click(screen.getByRole('button', { name: /Áp dụng cho cả 2 Sofa 3 chỗ/ }));
    await waitFor(() => expect(items().map((i) => i.color)).toEqual(['#475569', undefined, '#475569']));
    expect(undoCount()).toBe(1);
    expect(await screen.findByText(/Đã đổi màu 2/)).toBeTruthy();
  });

  it('chỉ một module thì không có nút áp dụng cho tất cả', async () => {
    addAndSelect('sofa-3', { x: 2000, y: 1500 });
    wrap(<PropertiesPanel />);
    await screen.findByRole('group', { name: 'Bảng màu' });
    expect(screen.queryByRole('button', { name: /Áp dụng cho cả/ })).toBeNull();
  });

  it('nhãn theo loại: nội thất "Màu sắc", cửa đi "Màu cánh cửa", cửa sổ "Màu khung", người "Màu áo"', async () => {
    const cases: [string, { x: number; y: number }, string, number][] = [
      ['sofa-3', { x: 2000, y: 1500 }, 'Màu sắc', 0],
      ['door-1', { x: 2000, y: 100 }, 'Màu cánh cửa', 12],
      ['win-1', { x: 2000, y: 100 }, 'Màu khung', 12],
      ['person-m', { x: 2000, y: 1500 }, 'Màu áo', 0],
    ];
    for (const [id, at, label, thr] of cases) {
      useScene.getState().load(emptyScene());
      addAndSelect(id, at, thr);
      const view = wrap(<PropertiesPanel />);
      expect(await screen.findByText(label)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Tím' }));
      await waitFor(() => expect(items()[0].color).toBe('#7c3aed'));
      view.unmount();
    }
  });
});

describe('màu mặc định khi thêm module', () => {
  it('nội thất và cửa có ô "màu mặc định"; người thì không (đã có "Màu áo")', async () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm module/ }));
    await screen.findByLabelText('Tên');
    expect(screen.getByText('Màu mặc định (tùy chọn)')).toBeTruthy();

    fireEvent.mouseDown(screen.getByLabelText('Loại module'));
    const door = await screen.findAllByTitle('Cửa đi');
    fireEvent.click(door[door.length - 1]);
    expect(await screen.findByText('Màu cánh / khung (tùy chọn)')).toBeTruthy();

    fireEvent.mouseDown(screen.getByLabelText('Loại module'));
    const person = await screen.findAllByTitle('Người (tham chiếu tỉ lệ)');
    fireEvent.click(person[person.length - 1]);
    await screen.findByLabelText('Tư thế');
    expect(screen.queryByText('Màu mặc định (tùy chọn)')).toBeNull();
    expect(screen.queryByText('Màu cánh / khung (tùy chọn)')).toBeNull();
    expect(screen.getByText('Màu áo')).toBeTruthy();
  });

  it('không chọn màu mặc định thì module lưu ra không có màu (dùng màu theo nhóm)', async () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm module/ }));
    fireEvent.change(await screen.findByLabelText('Tên'), { target: { value: 'Kệ' } });
    fireEvent.change(screen.getByLabelText('Dài (mặt trước)'), { target: { value: '800' } });
    fireEvent.change(screen.getByLabelText('Rộng (độ sâu)'), { target: { value: '300' } });
    fireEvent.change(screen.getByLabelText('Cao'), { target: { value: '1800' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào thư viện' }));
    await waitFor(() => expect(useCustomModules.getState().modules).toHaveLength(1));
    expect(useCustomModules.getState().modules[0].color).toBeUndefined();
  });
});
