// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Toolbar } from '../../app/layout/Toolbar';
import { emptyScene, useScene } from '../../scene/store';
import { useUi } from '../../ui/store';
import { ToastBridge } from '../../ui/ToastBridge';
import { PropertiesPanel } from './PropertiesPanel';

const wrap = (ui: React.ReactNode) =>
  render(
    <ConfigProvider locale={viVN}>
      <AntApp>
        {ui}
        <ToastBridge />
      </AntApp>
    </ConfigProvider>,
  );
const room = () => useScene.getState().scene.room;
const setNum = (label: string, value: string) => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useUi.setState({ roomEdit: false, selVertex: null, selPartition: null });
});
afterEach(cleanup);

describe('sửa hình phòng và vách ngăn trong panel', () => {
  it('chọn mẫu "Phòng 5 góc": hiện trình sửa đỉnh với 5 đỉnh và 5 cạnh', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByText('Phòng 5 góc'));
    expect(room().layout?.kind).toBe('poly');
    expect(await screen.findByText('Đỉnh (5)')).toBeTruthy();
    expect(screen.getAllByText(/^Cạnh \d→\d$/)).toHaveLength(5);
  });

  it('nhập tọa độ đỉnh bằng số thì hình phòng đổi; nhập hình tự cắt thì bị từ chối và báo lỗi', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByText('Phòng 5 góc'));
    await screen.findByText('Đỉnh (5)');

    setNum('Đỉnh 2 X', '5.5');
    await waitFor(() => expect(room().points[1].x).toBe(5500));

    // bước 1 hợp lệ: đỉnh 2 về (0.5; 0) nên được áp dụng
    setNum('Đỉnh 2 X', '0.5');
    await waitFor(() => expect(room().points[1]).toEqual({ x: 500, y: 0 }));
    // bước 2 làm cạnh tự cắt nhau: bị từ chối, hình giữ nguyên như sau bước 1
    const undoBefore = useScene.temporal.getState().pastStates.length;
    setNum('Đỉnh 2 Y', '5');
    expect(await screen.findByText(/cắt nhau/)).toBeTruthy();
    expect(room().points[1]).toEqual({ x: 500, y: 0 });
    expect(useScene.temporal.getState().pastStates.length).toBe(undoBefore); // bị từ chối thì không tạo mốc hoàn tác
  });

  it('bo góc bằng ô R: đa giác sàn có thêm điểm của cung tròn', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByText('Phòng 5 góc'));
    await screen.findByText('Đỉnh (5)');
    const before = room().points.length;
    setNum('Đỉnh 1 bo góc', '600');
    await waitFor(() => expect(room().points.length).toBeGreaterThan(before));
  });

  it('đổi chiều dài một cạnh bằng số', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByText('Phòng 5 góc'));
    await screen.findByText('Đỉnh (5)');
    setNum('Cạnh 1→2', '4');
    await waitFor(() => expect(room().points[1]).toEqual({ x: 4000, y: 0 }));
  });

  it('phòng chữ nhật: "Chuyển sang vẽ tự do" giữ nguyên hình, rồi nút xóa đỉnh bị khóa khi chỉ còn 3', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Chuyển sang vẽ tự do/ }));
    expect(room().layout?.kind).toBe('poly');
    expect(room().points).toHaveLength(4);
    await screen.findByText('Đỉnh (4)');
    fireEvent.click(screen.getAllByTitle('Xóa đỉnh')[0]);
    await screen.findByText('Đỉnh (3)');
    for (const btn of screen.getAllByTitle('Xóa đỉnh')) expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('thêm vách ngăn: xuất hiện trong danh sách, bật chế độ sửa, sửa độ dày bằng số', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm vách/ }));
    expect(room().partitions).toHaveLength(1);
    expect(useUi.getState().roomEdit).toBe(true);
    expect(await screen.findByText('Vách ngăn (1)')).toBeTruthy();

    setNum('Dày', '150');
    await waitFor(() => expect(room().partitions![0].thickness).toBe(150));
    setNum('Dày', '9999'); // ngoài dải: bị kẹp về 500 kèm thông báo
    await waitFor(() => expect(room().partitions![0].thickness).toBe(500));
    expect(await screen.findByText(/Cho phép từ/)).toBeTruthy();

    fireEvent.click(screen.getByTitle('Xóa vách'));
    await waitFor(() => expect(room().partitions).toBeUndefined());
  });

  it('chọn mẫu có vách ("Phòng chia đôi bằng vách") thì vách hiện trong danh sách', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByText('Phòng chia đôi bằng vách'));
    expect(await screen.findByText('Vách ngăn (1)')).toBeTruthy();
  });

  it('chỉ rời ô (không sửa gì) thì không làm thay đổi hình phòng hay tạo mốc hoàn tác', async () => {
    wrap(<PropertiesPanel />);
    fireEvent.click(screen.getByText('Phòng xiên (hình thang)'));
    await screen.findByText('Đỉnh (4)');
    const before = room();
    const undo = useScene.temporal.getState().pastStates.length;
    for (const label of ['Cạnh 1→2', 'Cạnh 2→3', 'Đỉnh 3 X']) {
      const input = screen.getByLabelText(label);
      fireEvent.focus(input);
      fireEvent.blur(input);
    }
    expect(room()).toBe(before);
    expect(useScene.temporal.getState().pastStates.length).toBe(undo);
  });

  it('thanh công cụ: nút "Sửa hình phòng" bật/tắt chế độ sửa', () => {
    wrap(<Toolbar wide leftActive rightActive onToggleLeft={() => {}} onToggleRight={() => {}} />);
    const btn = screen.getByRole('button', { name: 'Sửa hình phòng' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(btn);
    expect(useUi.getState().roomEdit).toBe(true);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(btn);
    expect(useUi.getState().roomEdit).toBe(false);
  });
});
