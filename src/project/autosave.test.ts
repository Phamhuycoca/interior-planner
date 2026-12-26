// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAFT_KEY, loadDraft, restoreDraft, saveDraft, startAutosave, type KV } from './autosave';
import { commitOutline, placeModule } from '../scene/actions';
import { useProject } from './project';
import { emptyScene, useScene } from '../scene/store';
import { findModule } from '../catalog/useCatalog';

const memory = () => {
  const data = new Map<string, string>();
  const writes: string[] = [];
  const kv: KV & { data: Map<string, string>; writes: string[] } = {
    data,
    writes,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      writes.push(k);
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
  return kv;
};
const add = (id: string, at: { x: number; y: number }) => placeModule(findModule(id)!, at, 0);

beforeEach(() => {
  useScene.getState().load(emptyScene());
  useScene.temporal.getState().clear();
  useProject.setState({ name: '' });
});
afterEach(() => vi.useRealTimers());

describe('bản nháp', () => {
  it('lưu rồi đọc lại đúng; chưa lưu thì null', () => {
    const kv = memory();
    expect(loadDraft(kv)).toBeNull();
    add('sofa-3', { x: 2000, y: 1500 });
    saveDraft(kv, 'Nhà A', useScene.getState().scene);
    const d = loadDraft(kv)!;
    expect(d.name).toBe('Nhà A');
    expect(d.scene).toEqual(useScene.getState().scene);
  });

  it('bản nháp hỏng / quá mới / phòng sai thì bỏ qua, không ném lỗi', () => {
    const kv = memory();
    for (const bad of ['', '{', 'null', '[]', '{"version":99,"scene":{}}', '{"version":1,"scene":{"room":{}}}', '{"version":"1"}']) {
      kv.setItem(DRAFT_KEY, bad);
      expect(loadDraft(kv)).toBeNull();
      expect(restoreDraft(kv)).toBe(false);
    }
    expect(useScene.getState().scene).toEqual(emptyScene()); // không bị ghi đè
  });

  it('khôi phục: nạp thiết kế và tên, xóa lịch sử hoàn tác', () => {
    const kv = memory();
    add('sofa-3', { x: 2000, y: 1500 });
    commitOutline([{ x: 0, y: 0 }, { x: 6000, y: 0 }, { x: 6000, y: 4000 }, { x: 0, y: 4000 }]);
    saveDraft(kv, 'Nhà B', useScene.getState().scene);
    const saved = structuredClone(useScene.getState().scene);

    useScene.getState().load(emptyScene());
    expect(restoreDraft(kv)).toBe(true);
    expect(useScene.getState().scene).toEqual(saved);
    expect(useProject.getState().name).toBe('Nhà B');
    expect(useScene.temporal.getState().pastStates).toHaveLength(0);
  });

  it('bản nháp có module sai thì chỉ bỏ module sai, vẫn khôi phục phần còn lại', () => {
    const kv = memory();
    add('sofa-3', { x: 2000, y: 1500 });
    const draft = JSON.parse(JSON.stringify({ version: 1, name: 'x', scene: useScene.getState().scene }));
    draft.scene.items.push({ id: 'bad', width: 'x' });
    kv.setItem(DRAFT_KEY, JSON.stringify(draft));
    expect(loadDraft(kv)!.scene.items).toHaveLength(1);
  });
});

describe('tự lưu', () => {
  it('gom nhiều thay đổi liên tiếp thành một lần ghi sau độ trễ', () => {
    vi.useFakeTimers();
    const kv = memory();
    const stop = startAutosave(kv, 800);
    add('sofa-3', { x: 2000, y: 1500 });
    add('coffee-table', { x: 1000, y: 1000 });
    vi.advanceTimersByTime(799);
    expect(kv.writes).toHaveLength(0);
    vi.advanceTimersByTime(2);
    expect(kv.writes).toEqual([DRAFT_KEY]);
    expect(loadDraft(kv)!.scene.items).toHaveLength(2);
    stop();
  });

  it('đổi tên dự án cũng được tự lưu; không đổi gì thì không ghi', () => {
    vi.useFakeTimers();
    const kv = memory();
    const stop = startAutosave(kv, 500);
    vi.advanceTimersByTime(5000);
    expect(kv.writes).toHaveLength(0);
    useProject.getState().setName('Tên mới');
    vi.advanceTimersByTime(600);
    expect(loadDraft(kv)!.name).toBe('Tên mới');
    useScene.getState().select('x'); // chỉ đổi lựa chọn, không đổi thiết kế
    vi.advanceTimersByTime(5000);
    expect(kv.writes).toHaveLength(1);
    stop();
  });

  it('ghi ngay khi tab bị ẩn hoặc đóng, không chờ hết độ trễ', () => {
    vi.useFakeTimers();
    const kv = memory();
    const stop = startAutosave(kv, 10_000);
    add('sofa-3', { x: 2000, y: 1500 });
    expect(kv.writes).toHaveLength(0);
    window.dispatchEvent(new Event('pagehide'));
    expect(kv.writes).toHaveLength(1);
    add('coffee-table', { x: 1000, y: 1000 });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(kv.writes).toHaveLength(2);
    expect(loadDraft(kv)!.scene.items).toHaveLength(2);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    stop();
  });

  it('tắt tự lưu thì không ghi nữa', () => {
    vi.useFakeTimers();
    const kv = memory();
    const stop = startAutosave(kv, 100);
    stop();
    add('sofa-3', { x: 2000, y: 1500 });
    vi.advanceTimersByTime(1000);
    expect(kv.writes).toHaveLength(0);
  });

  it('khôi phục rồi bật tự lưu: việc nạp bản nháp không bị coi là thay đổi cần ghi lại', () => {
    vi.useFakeTimers();
    const kv = memory();
    add('sofa-3', { x: 2000, y: 1500 });
    saveDraft(kv, 'A', useScene.getState().scene);
    useScene.getState().load(emptyScene());
    kv.writes.length = 0;
    expect(restoreDraft(kv)).toBe(true);
    const stop = startAutosave(kv, 100);
    vi.advanceTimersByTime(1000);
    expect(kv.writes).toHaveLength(0);
    stop();
  });
});
