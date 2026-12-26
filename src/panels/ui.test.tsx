// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useCustomModules } from '../catalog/customModuleStore';
import { emptyScene, useScene } from '../scene/store';
import { ToastBridge } from '../ui/ToastBridge';
import { useUi } from '../ui/store';
import { CatalogPanel } from './catalog/CatalogPanel';
import { PropertiesPanel } from './properties/PropertiesPanel';

const wrap = (ui: React.ReactNode) =>
  render(
    <ConfigProvider locale={viVN}>
      <AntApp>
        {ui}
        <ToastBridge />
      </AntApp>
    </ConfigProvider>,
  );

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useCustomModules.setState({ modules: [] });
});
afterEach(cleanup);

describe('giao diện antd (render thật trong jsdom)', () => {
  it('thư viện hiện module có sẵn; nhấp một module thì thêm vào phòng', () => {
    wrap(<CatalogPanel />);
    expect(screen.getByText('Thư viện module')).toBeTruthy();
    fireEvent.click(screen.getByText('Sofa 3 chỗ'));
    expect(useScene.getState().scene.items.map((i) => i.moduleId)).toEqual(['sofa-3']);
  });

  it('Thêm module: nhập form, lưu, module "Của tôi" xuất hiện trong thư viện và store', async () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm module/ }));

    fireEvent.change(await screen.findByLabelText('Tên'), { target: { value: 'Tủ giày 3 ngăn' } });
    fireEvent.change(screen.getByLabelText('Dài (mặt trước)'), { target: { value: '800' } });
    fireEvent.change(screen.getByLabelText('Rộng (độ sâu)'), { target: { value: '350' } });
    fireEvent.change(screen.getByLabelText('Cao'), { target: { value: '1100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào thư viện' }));

    await waitFor(() => expect(useCustomModules.getState().modules).toHaveLength(1));
    const m = useCustomModules.getState().modules[0];
    expect(m).toMatchObject({ name: 'Tủ giày 3 ngăn', category: 'Khác', size: { width: 800, depth: 350, height: 1100 }, custom: true });
    expect(await screen.findByText('Của tôi')).toBeTruthy();
  });

  it('Thêm module: dữ liệu sai thì báo lỗi và không lưu', async () => {
    wrap(<CatalogPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm module/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Thêm vào thư viện' }));
    expect(await screen.findByText('Nhập tên module')).toBeTruthy();
    expect(useCustomModules.getState().modules).toHaveLength(0);
  });

  it('Panel phải: nhập dài phòng bằng ô số antd thì scene đổi theo', async () => {
    wrap(<PropertiesPanel />);
    const input = screen.getByLabelText('Dài');
    fireEvent.change(input, { target: { value: '6' } });
    fireEvent.blur(input);
    await waitFor(() => expect(useScene.getState().scene.room.layout).toMatchObject({ kind: 'rect', width: 6000 }));
  });

  it('Panel phải: nhập ngoài dải thì bị kẹp và có thông báo', async () => {
    wrap(<PropertiesPanel />);
    const input = screen.getByLabelText('Dài');
    fireEvent.change(input, { target: { value: '99' } });
    fireEvent.blur(input);
    await waitFor(() => expect(useScene.getState().scene.room.layout).toMatchObject({ width: 30000 }));
    expect(await screen.findByText(/Cho phép từ/)).toBeTruthy();
  });

  it('Chọn một mẫu phòng có sẵn thì đổi hình dạng phòng', () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByText('Phòng chữ L'));
    expect(useScene.getState().scene.room.layout?.kind).toBe('L');
    expect(useScene.getState().scene.room.points).toHaveLength(6);
  });

  it('ToastBridge hiển thị thông báo từ showToast', async () => {
    wrap(<div />);
    useUi.getState().showToast('Xin chào từ action');
    expect(await screen.findByText('Xin chào từ action')).toBeTruthy();
  });
});
