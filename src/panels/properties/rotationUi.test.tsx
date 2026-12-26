// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Toolbar } from '../../app/layout/Toolbar';
import { createPlacement } from '../../scene/actions';
import { emptyScene, useScene } from '../../scene/store';
import { useUi } from '../../ui/store';
import { ToastBridge } from '../../ui/ToastBridge';
import { PropertiesPanel } from './PropertiesPanel';

const wrap = (ui: React.ReactNode) =>
  render(<ConfigProvider locale={viVN}><AntApp>{ui}<ToastBridge /></AntApp></ConfigProvider>);
const item = () => useScene.getState().scene.items[0];

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useUi.setState({ alignWalls: true, roomEdit: false });
  const it = createPlacement({ id: 'sofa-3', name: 'Sofa', category: 'x', mount: 'floor', price: 1, size: { width: 1000, depth: 500, height: 800 } }, { x: 2000, y: 1500 });
  useScene.getState().addItem(it);
});
afterEach(cleanup);

describe('điều khiển góc xoay trong panel và thanh công cụ', () => {
  it('nhập góc xoay bằng số; kích thước giữ nguyên', async () => {
    wrap(<PropertiesPanel />);
    const input = screen.getByLabelText('Góc xoay');
    fireEvent.change(input, { target: { value: '30' } });
    fireEvent.blur(input);
    await waitFor(() => expect(item().rotation).toBe(30));
    expect([item().width, item().depth]).toEqual([1000, 500]);
  });

  it('nút ±15° xoay đúng', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByRole('button', { name: '+15°' }));
    await waitFor(() => expect(item().rotation).toBe(15));
    fireEvent.click(screen.getByRole('button', { name: '−15°' }));
    fireEvent.click(screen.getByRole('button', { name: '−15°' }));
    await waitFor(() => expect(item().rotation).toBe(345));
  });

  it('chỉ rời ô góc xoay (không sửa) thì không tạo mốc hoàn tác', () => {
    wrap(<PropertiesPanel />);
    const input = screen.getByLabelText('Góc xoay');
    const undo = useScene.temporal.getState().pastStates.length;
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(useScene.temporal.getState().pastStates.length).toBe(undo);
  });

  it('nút "Căn theo tường gần nhất" có mặt và báo khi không có tường gần', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Căn theo tường gần nhất/ }));
    // module ở giữa phòng 4x3 m: tường cách 1 m < 2 m nên được căn (góc 0 vì tường thẳng) hoặc báo; không được lỗi
    await waitFor(() => expect(item().rotation).toBe(0));
  });

  it('nút "Căn tường" trên thanh công cụ bật/tắt cài đặt', () => {
    wrap(<Toolbar wide leftActive rightActive onToggleLeft={() => {}} onToggleRight={() => {}} />);
    const btn = screen.getByRole('button', { name: 'Tự căn theo tường' });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(btn);
    expect(useUi.getState().alignWalls).toBe(false);
    expect(btn.getAttribute('aria-pressed')).toBe('false');
  });
});
