// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useShortcuts } from '../editor2d/useShortcuts';
import { useCustomModules } from '../catalog/customModuleStore';
import { findModule } from '../catalog/useCatalog';
import { placeModule } from '../scene/actions';
import { serializeProject, useProject } from '../scene/project';
import { emptyScene, useScene } from '../scene/store';
import { ToastBridge } from '../ui/ToastBridge';
import { useUi } from '../ui/store';
import { ProjectMenu } from './ProjectMenu';

const wrap = (ui: React.ReactNode) =>
  // tắt hiệu ứng chuyển động: trong jsdom hộp thoại đã đóng không bao giờ "chạy xong animation" nên sẽ nằm lại DOM
  render(<ConfigProvider locale={viVN} theme={{ token: { motion: false } }}><AntApp>{ui}<ToastBridge /></AntApp></ConfigProvider>);
const items = () => useScene.getState().scene.items;
const add = (id: string, at: { x: number; y: number }) => placeModule(findModule(id)!, at, 0);

// ---- giả lập tải file về ----
let downloads: { filename: string; blob: Blob }[] = [];
const readBlob = (b: Blob) =>
  new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsText(b);
  });

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useCustomModules.setState({ modules: [] });
  useProject.setState({ name: '' });
  useUi.setState({ toast: null, paintMode: false, roomEdit: false });
  downloads = [];
  let last: Blob | null = null;
  URL.createObjectURL = vi.fn((b: Blob) => ((last = b), 'blob:mock'));
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    if (last) downloads.push({ filename: this.download, blob: last });
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openMenu = async () => {
  fireEvent.click(screen.getByRole('button', { name: /^Dự án/ }));
};
const clickItem = async (text: string) => fireEvent.click(await screen.findByText(text));
const projectFile = (name = 'Nhà mẫu') => {
  const text = serializeProject(name, useScene.getState().scene, useCustomModules.getState().modules);
  return new File([text], 'nha-mau.json', { type: 'application/json' });
};
const chooseFile = (file: File) => fireEvent.change(screen.getByLabelText('Chọn file dự án'), { target: { files: [file] } });

describe('menu Dự án', () => {
  it('Lưu dự án ra file: tải về đúng tên, nội dung là dự án đọc lại được, có thông báo', async () => {
    add('sofa-3', { x: 2000, y: 1500 });
    wrap(<ProjectMenu />);
    await openMenu();
    await clickItem('Lưu dự án ra file');
    expect(downloads).toHaveLength(1);
    expect(downloads[0].filename).toBe('du-an.json');
    const file = JSON.parse(await readBlob(downloads[0].blob));
    expect(file).toMatchObject({ kind: 'project', version: 1 });
    expect(file.scene.items).toHaveLength(1);
    expect(await screen.findByText('Đã lưu dự án vào file du-an.json')).toBeTruthy();
  });

  it('Đặt tên dự án: tên hiện trên nút, đổi tên file khi lưu', async () => {
    wrap(<ProjectMenu />);
    await openMenu();
    await clickItem('Đặt tên dự án…');
    const input = await screen.findByLabelText('Tên dự án');
    fireEvent.change(input, { target: { value: 'Căn hộ Q7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu tên' }));
    await waitFor(() => expect(useProject.getState().name).toBe('Căn hộ Q7'));
    expect(screen.getByRole('button', { name: 'Dự án: Căn hộ Q7' })).toBeTruthy();

    await openMenu();
    await clickItem('Lưu dự án ra file');
    expect(downloads[0].filename).toBe('can-ho-q7.json');
  });

  it('Mở dự án từ file vào thiết kế trống: thay thế ngay, đặt tên, báo số module', async () => {
    add('sofa-3', { x: 2000, y: 1500 });
    add('coffee-table', { x: 1000, y: 1000 });
    const file = projectFile('Nhà mẫu');
    useScene.getState().load(emptyScene());
    wrap(<ProjectMenu />);
    chooseFile(file);
    await waitFor(() => expect(items()).toHaveLength(2));
    expect(useProject.getState().name).toBe('Nhà mẫu');
    expect(await screen.findByText(/Đã mở "Nhà mẫu": 2 module/)).toBeTruthy();
    expect(useScene.temporal.getState().pastStates).toHaveLength(0);
  });

  it('file sai (không phải JSON / file mẫu / dự án mới hơn) bị từ chối, thiết kế giữ nguyên', async () => {
    add('sofa-3', { x: 2000, y: 1500 });
    wrap(<ProjectMenu />);
    chooseFile(new File(['không phải json {'], 'a.json'));
    expect(await screen.findByText('File không phải JSON hợp lệ')).toBeTruthy();
    chooseFile(new File([JSON.stringify({ app: 'interior-planner', templates: [] })], 'mau.json'));
    expect(await screen.findByText(/không phải file dự án/)).toBeTruthy();
    chooseFile(new File([JSON.stringify({ kind: 'project', version: 99, scene: {} })], 'moi.json'));
    expect(await screen.findByText(/phiên bản mới hơn/)).toBeTruthy();
    expect(items()).toHaveLength(1);
    expect(document.querySelector('.ant-modal-confirm')).toBeNull(); // file sai thì không hỏi xác nhận
  });

  it('thiết kế đang có nội dung: hỏi xác nhận; Hủy giữ nguyên, Mở dự án thì thay thế', async () => {
    add('sofa-3', { x: 2000, y: 1500 });
    const file = projectFile('Bản khác');
    add('coffee-table', { x: 1000, y: 1000 }); // thiết kế hiện tại khác file
    wrap(<ProjectMenu />);

    chooseFile(file);
    expect((await screen.findAllByText('Mở dự án này?')).length).toBeGreaterThan(0); // antd hiện tiêu đề ở cả đầu và thân hộp thoại
    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(document.querySelector('.ant-modal-confirm')).toBeNull());
    expect(items()).toHaveLength(2);

    chooseFile(file);
    await screen.findAllByText('Mở dự án này?');
    fireEvent.click(screen.getByRole('button', { name: 'Mở dự án' }));
    await waitFor(() => expect(items()).toHaveLength(1));
    expect(useProject.getState().name).toBe('Bản khác');
  });

  it('Dự án mới: thiết kế có nội dung thì hỏi, trống thì làm luôn', async () => {
    add('sofa-3', { x: 2000, y: 1500 });
    useProject.getState().setName('Cũ');
    wrap(<ProjectMenu />);
    await openMenu();
    await clickItem('Dự án mới');
    await screen.findAllByText('Tạo dự án mới?');
    expect(items()).toHaveLength(1); // chưa xóa khi chưa xác nhận
    fireEvent.click(screen.getByRole('button', { name: 'Xóa và tạo mới' }));
    await waitFor(() => expect(items()).toHaveLength(0));
    expect(useProject.getState().name).toBe('');
    expect(await screen.findByText('Đã tạo dự án mới')).toBeTruthy();

    // đã trống: không còn hỏi
    await openMenu();
    await clickItem('Dự án mới');
    expect(await screen.findByText('Đã tạo dự án mới')).toBeTruthy();
    expect(screen.queryAllByText('Tạo dự án mới?')).toHaveLength(0);
  });
});

describe('Ctrl+S', () => {
  function Harness() {
    useShortcuts();
    return <div>x</div>;
  }
  it('lưu dự án ra file và chặn trình duyệt lưu cả trang', async () => {
    add('sofa-3', { x: 2000, y: 1500 });
    wrap(<Harness />);
    const ev = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true, bubbles: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(downloads).toHaveLength(1);
    expect(JSON.parse(await readBlob(downloads[0].blob)).scene.items).toHaveLength(1);
  });

  it('đang gõ trong ô nhập thì không bị chặn', () => {
    wrap(<><Harness /><input aria-label="o" /></>);
    const input = screen.getByLabelText('o');
    const ev = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true, bubbles: true });
    input.dispatchEvent(ev);
    expect(downloads).toHaveLength(0);
  });
});
