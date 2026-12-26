// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useCustomModules } from '../../catalog/customModuleStore';
import { findModule } from '../../catalog/useCatalog';
import { createPlacement, placeModule } from '../../scene/actions';
import { isPlacementValid } from '../../scene/geometry/geometry';
import { emptyScene, useScene } from '../../scene/store';
import { ToastBridge } from '../../ui/ToastBridge';
import { useUi } from '../../ui/store';
import { CatalogPanel } from '../catalog/CatalogPanel';
import { PropertiesPanel } from './PropertiesPanel';

const wrap = (ui: React.ReactNode) =>
  render(<ConfigProvider locale={viVN}><AntApp>{ui}<ToastBridge /></AntApp></ConfigProvider>);
const items = () => useScene.getState().scene.items;
const room = () => useScene.getState().scene.room;
/** Khu vực thông tin module đang chọn (panel còn có phần Phòng cũng có ô "Rộng", "Dài"...). */
const moduleSection = (title: string) => within(screen.getByText(title).closest('section') as HTMLElement);

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useCustomModules.setState({ modules: [] });
  useUi.setState({ alignWalls: true });
});
afterEach(cleanup);

const addAndSelect = (id: string, at = { x: 2000, y: 100 }) => {
  placeModule(findModule(id)!, at, 12);
  const it = items()[items().length - 1];
  useScene.getState().select(it.id);
  return it;
};

describe('thư viện: nhóm Cửa và Người', () => {
  it('có hai nhóm mới với đủ module, người hiện "Tham chiếu tỉ lệ" thay cho giá', () => {
    wrap(<CatalogPanel />);
    expect(screen.getByText('Cửa')).toBeTruthy();
    expect(screen.getByText('Người')).toBeTruthy();
    for (const name of ['Cửa đi 1 cánh', 'Cửa đi 2 cánh', 'Cửa trượt', 'Lối đi không cánh', 'Cửa sổ 2 ô trượt', 'Cửa sổ lớn cố định', 'Cửa sổ nhỏ', 'Người đứng (nam)', 'Người đứng (nữ)', 'Trẻ em', 'Người ngồi']) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    expect(screen.getAllByText('Tham chiếu tỉ lệ')).toHaveLength(4);
    expect(screen.getByText('Rộng 900 × cao 2100 mm')).toBeTruthy(); // cửa hiện rộng × cao
  });

  it('nhấp "Cửa đi 1 cánh": cửa nằm trên tường, hợp lệ', () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByText('Cửa đi 1 cánh'));
    expect(items()).toHaveLength(1);
    expect(items()[0]).toMatchObject({ kind: 'opening', swing: 'single' });
    expect(isPlacementValid(items()[0], room(), items())).toBe(true);
  });

  it('nhấp "Người ngồi" và "Cửa sổ 2 ô trượt": người trong phòng, cửa sổ có bệ 900', () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByText('Người ngồi'));
    fireEvent.click(screen.getByText('Cửa sổ 2 ô trượt'));
    expect(items().map((i) => i.kind)).toEqual(['person', 'opening']);
    expect(items()[1].elevation).toBe(900);
    expect(items().every((i) => isPlacementValid(i, room(), items()))).toBe(true);
  });
});

describe('panel thuộc tính cho cửa và người', () => {
  it('cửa đi: có Lật mặt và Đổi bản lề; không có góc xoay, độ sâu, bệ cửa sổ', async () => {
    const d = addAndSelect('door-1');
    wrap(<PropertiesPanel />);
    await screen.findByText('Cửa đã chọn');
    const sec = moduleSection('Cửa đã chọn');
    expect(sec.getByLabelText('Rộng cửa')).toBeTruthy();
    expect(sec.queryByLabelText('Góc xoay')).toBeNull();
    expect(sec.queryByLabelText('Rộng')).toBeNull(); // độ sâu = độ dày tường, không cho sửa
    expect(sec.queryByLabelText('Bệ cửa sổ')).toBeNull();
    expect(sec.queryByLabelText('Cách sàn')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Lật mặt/ }));
    await waitFor(() => expect(items()[0]).toMatchObject({ rotation: 180, flip: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Đổi bản lề' }));
    await waitFor(() => expect(items()[0].hinge).toBe('right'));
    expect(d.id).toBe(items()[0].id);
  });

  it('cửa 2 cánh không có "Đổi bản lề"; cửa sổ có "Bệ cửa sổ" và đổi được độ cao', async () => {
    addAndSelect('door-2');
    const view = wrap(<PropertiesPanel />);
    await screen.findByText('Cửa đã chọn');
    expect(screen.queryByRole('button', { name: 'Đổi bản lề' })).toBeNull();
    view.unmount();

    useScene.getState().load(emptyScene());
    addAndSelect('win-1');
    wrap(<PropertiesPanel />);
    expect(await screen.findByText('Cửa sổ đã chọn')).toBeTruthy();
    const sill = screen.getByLabelText('Bệ cửa sổ');
    fireEvent.change(sill, { target: { value: '1000' } });
    fireEvent.blur(sill);
    await waitFor(() => expect(items()[0].elevation).toBe(1000));
  });

  it('người: có "Hướng nhìn" xoay tự do, không có nút căn theo tường', async () => {
    addAndSelect('person-m', { x: 2000, y: 1500 });
    wrap(<PropertiesPanel />);
    expect(await screen.findByText('Người đã chọn')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Căn theo tường gần nhất/ })).toBeNull();
    const facing = screen.getByLabelText('Hướng nhìn');
    fireEvent.change(facing, { target: { value: '120' } });
    fireEvent.blur(facing);
    await waitFor(() => expect(items()[0].rotation).toBe(120));
  });

  it('nội thất thường vẫn đủ điều khiển như trước', async () => {
    addAndSelect('sofa-3', { x: 2000, y: 1500 });
    wrap(<PropertiesPanel />);
    await screen.findByText('Module đã chọn');
    const sec = moduleSection('Module đã chọn');
    expect(sec.getByLabelText('Góc xoay')).toBeTruthy();
    expect(sec.getByLabelText('Rộng')).toBeTruthy();
    expect(sec.getByRole('button', { name: /Căn theo tường gần nhất/ })).toBeTruthy();
  });
});

describe('thêm module cửa tự tạo', () => {
  const pickKind = async (label: string) => {
    fireEvent.mouseDown(screen.getByLabelText('Loại module'));
    const options = await screen.findAllByTitle(label);
    fireEvent.click(options[options.length - 1]);
  };

  it('chọn Loại = Cửa đi: điền sẵn kích thước, ẩn "Cách lắp", lưu ra module cửa gắn tường', async () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm module/ }));
    await screen.findByLabelText('Tên');
    await pickKind('Cửa đi');

    await screen.findByLabelText('Rộng cửa');
    expect((screen.getByLabelText('Rộng cửa') as HTMLInputElement).value).toBe('900');
    expect(screen.getByLabelText('Độ dày tường')).toBeTruthy();
    expect(screen.queryByLabelText('Cách lắp')).toBeNull();
    expect(screen.queryByText(/Mô hình 3D/)).not.toBeNull(); // khối ẩn bằng CSS, vẫn trong DOM

    fireEvent.change(screen.getByLabelText('Tên'), { target: { value: 'Cửa phòng ngủ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào thư viện' }));

    await waitFor(() => expect(useCustomModules.getState().modules).toHaveLength(1));
    expect(useCustomModules.getState().modules[0]).toMatchObject({
      name: 'Cửa phòng ngủ', category: 'Cửa', kind: 'opening', mount: 'wall', defaultElevation: 0,
      size: { width: 900, depth: 150, height: 2100 }, opening: { type: 'door', style: 'swing' },
    });
  });

  it('chọn Loại = Cửa sổ: có ô "Cao bệ cửa sổ" mặc định 900', async () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm module/ }));
    await screen.findByLabelText('Tên');
    await pickKind('Cửa sổ');
    const sill = await screen.findByLabelText('Cao bệ cửa sổ');
    expect((sill as HTMLInputElement).value).toBe('900');
  });

  it('chọn Loại = Người: hiện tư thế và màu áo, lưu ra module người đứng sàn', async () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm module/ }));
    await screen.findByLabelText('Tên');
    await pickKind('Người (tham chiếu tỉ lệ)');
    await screen.findByLabelText('Tư thế');
    fireEvent.change(screen.getByLabelText('Tên'), { target: { value: 'Khách hàng' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào thư viện' }));
    await waitFor(() => expect(useCustomModules.getState().modules).toHaveLength(1));
    expect(useCustomModules.getState().modules[0]).toMatchObject({
      kind: 'person', mount: 'floor', category: 'Người', person: { pose: 'stand' },
    });
  });

  it('module cửa tự tạo dùng được: nhấp thêm vào phòng ra đúng một cửa hợp lệ', async () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm module/ }));
    await screen.findByLabelText('Tên');
    await pickKind('Cửa đi');
    fireEvent.change(await screen.findByLabelText('Tên'), { target: { value: 'Cửa riêng' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào thư viện' }));
    await waitFor(() => expect(useCustomModules.getState().modules).toHaveLength(1));
    fireEvent.click(await screen.findByText('Cửa riêng'));
    expect(items()).toHaveLength(1);
    expect(items()[0].kind).toBe('opening');
    expect(isPlacementValid(items()[0], room(), items())).toBe(true);
    expect(createPlacement(findModule('door-1')!, { x: 0, y: 0 }).kind).toBe('opening');
  });
});
