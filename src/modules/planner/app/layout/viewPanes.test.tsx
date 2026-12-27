// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useElementSize } from '../../../../shared/useElementSize';
import type { ViewMode } from '../../ui/store';
import { paneClass, ViewPanes } from './ViewPanes';

const log = { mount2: 0, unmount2: 0, mount3: 0, unmount3: 0 };

function Pane({ id, visible }: { id: '2' | '3'; visible: boolean }) {
  useEffect(() => {
    log[`mount${id}` as 'mount2']++;
    return () => void log[`unmount${id}` as 'unmount2']++;
  }, [id]);
  return <div data-testid={`pane-${id}`} className={paneClass(visible)} />;
}
const panes = (mode: ViewMode) => (
  <ViewPanes mode={mode} render2d={(v) => <Pane id="2" visible={v} />} render3d={(v) => <Pane id="3" visible={v} />} />
);
const hidden = (id: '2' | '3') => screen.getByTestId(`pane-${id}`).classList.contains('pane-hidden');

beforeEach(() => {
  Object.assign(log, { mount2: 0, unmount2: 0, mount3: 0, unmount3: 0 });
});
afterEach(cleanup);

describe('paneClass', () => {
  it('ghép class; khung ẩn có pane-hidden', () => {
    expect(paneClass(true)).toBe('canvas-wrap');
    expect(paneClass(false)).toBe('canvas-wrap pane-hidden');
    expect(paneClass(true, 'painting', false, undefined)).toBe('canvas-wrap painting');
  });
});

describe('ViewPanes: đổi chế độ xem không dựng lại khung', () => {
  it('chỉ dựng khung đã từng cần: mở ở 2D thì chưa dựng 3D', () => {
    const { container } = render(panes('2d'));
    expect(screen.queryByTestId('pane-3')).toBeNull();
    expect(log).toMatchObject({ mount2: 1, mount3: 0 });
    expect(container.querySelector('.views')?.getAttribute('data-mode')).toBe('2d');
  });

  it('mở ở 3D thì chưa dựng 2D', () => {
    render(panes('3d'));
    expect(screen.queryByTestId('pane-2')).toBeNull();
    expect(log).toMatchObject({ mount2: 0, mount3: 1 });
  });

  it('2D -> 2D+3D -> 3D -> 2D...: mỗi khung chỉ dựng đúng một lần và không bao giờ bị hủy; khung ẩn chỉ đổi class', () => {
    const { rerender, container } = render(panes('2d'));
    rerender(panes('split'));
    expect(log.mount3).toBe(1);
    expect(hidden('2') || hidden('3')).toBe(false);
    expect(container.querySelector('.views')?.getAttribute('data-mode')).toBe('split');

    rerender(panes('3d'));
    expect(hidden('2')).toBe(true); // vẫn nằm trong trang, chỉ ẩn
    expect(hidden('3')).toBe(false);

    rerender(panes('2d'));
    expect(hidden('2')).toBe(false);
    expect(hidden('3')).toBe(true);

    for (const m of ['split', '3d', 'split', '2d', '3d', '2d', 'split'] as ViewMode[]) rerender(panes(m));
    expect(log).toEqual({ mount2: 1, unmount2: 0, mount3: 1, unmount3: 0 });
  });

  it('gỡ khỏi trang thì cả hai khung mới bị hủy', () => {
    const { rerender, unmount } = render(panes('split'));
    rerender(panes('2d'));
    unmount();
    expect(log).toEqual({ mount2: 1, unmount2: 1, mount3: 1, unmount3: 1 });
  });
});

describe('useElementSize: gom lần đổi kích thước, bỏ qua kích thước 0', () => {
  type RoCb = (entries: { contentRect: { width: number; height: number } }[]) => void;
  let fire: (w: number, h: number) => void;

  function Probe() {
    const [ref, size] = useElementSize<HTMLDivElement>(90);
    return <div ref={ref} data-testid="probe" data-size={`${size.width}x${size.height}`} />;
  }
  const size = () => screen.getByTestId('probe').getAttribute('data-size');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: RoCb) {
          fire = (w, h) => cb([{ contentRect: { width: w, height: h } }]);
        }
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const measure = (w: number, h: number) => act(() => fire(w, h));
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it('lần đo đầu áp dụng ngay', () => {
    render(<Probe />);
    expect(size()).toBe('0x0');
    measure(800, 600);
    expect(size()).toBe('800x600');
  });

  it('các lần sau chờ ổn định mới áp dụng; đổi liên tục chỉ áp dụng giá trị cuối', () => {
    render(<Probe />);
    measure(800, 600);
    measure(700, 600);
    wait(50);
    measure(600, 600);
    wait(50);
    measure(500, 600);
    expect(size()).toBe('800x600'); // đang trượt: canvas giữ nguyên
    wait(89);
    expect(size()).toBe('800x600');
    wait(2);
    expect(size()).toBe('500x600'); // một lần duy nhất khi ổn định
  });

  it('khung bị ẩn (kích thước 0) thì giữ kích thước cũ, hiện lại đúng kích thước cũ không cần dựng lại', () => {
    render(<Probe />);
    measure(800, 600);
    measure(0, 600);
    measure(0, 0);
    measure(1, 1);
    wait(500);
    expect(size()).toBe('800x600');
    measure(400, 600);
    wait(100);
    expect(size()).toBe('400x600');
  });

  it('đo lần đầu là 0 (khung đang ẩn lúc dựng) thì chờ tới lần đo thật đầu tiên rồi áp dụng ngay', () => {
    render(<Probe />);
    measure(0, 0);
    wait(500);
    expect(size()).toBe('0x0');
    measure(900, 500);
    expect(size()).toBe('900x500');
  });

  it('đo lại đúng kích thước đang có thì không gây cập nhật', () => {
    render(<Probe />);
    measure(800, 600);
    measure(800, 600);
    wait(200);
    expect(size()).toBe('800x600');
  });
});
