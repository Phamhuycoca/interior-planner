// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useMedia } from '../../shared/useMedia';
import { ResponsivePanel } from './ResponsivePanel';

const setMatches = (matches: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches, media: query, onchange: null,
    addListener: () => {}, removeListener: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
};

function Harness({ visible = true }: { visible?: boolean }) {
  const wide = useMedia('(min-width: 1100px)');
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>mở</button>
      <ResponsivePanel wide={wide} placement="left" open={open} visible={visible} onClose={() => setOpen(false)} title="Thư viện">
        <div>nội dung panel</div>
      </ResponsivePanel>
    </>
  );
}
const renderHarness = (visible = true) => render(<ConfigProvider><AntApp><Harness visible={visible} /></AntApp></ConfigProvider>);

afterEach(() => {
  cleanup();
  setMatches(false);
});

describe('ResponsivePanel + useMedia', () => {
  it('màn hình rộng: panel hiện sẵn như một cột, không có ngăn kéo', () => {
    setMatches(true);
    renderHarness();
    expect(screen.getByText('nội dung panel')).toBeTruthy();
    expect(document.querySelector('.ant-drawer')).toBeNull();
  });

  it('màn hình hẹp: panel ẩn cho tới khi mở ngăn kéo', async () => {
    setMatches(false);
    renderHarness();
    expect(screen.queryByText('nội dung panel')).toBeNull();
    fireEvent.click(screen.getByText('mở'));
    expect(await screen.findByText('nội dung panel')).toBeTruthy();
    expect(await screen.findByText('Thư viện')).toBeTruthy(); // tiêu đề ngăn kéo
    await waitFor(() => expect(document.querySelector('.ant-drawer')).not.toBeNull());
  });

  it('màn hình rộng: ẩn panel thì thu về cột 0 (vẫn dựng sẵn để trượt), hiện lại thì bỏ trạng thái thu', () => {
    setMatches(true);
    const { unmount } = renderHarness(false);
    const side = document.querySelector('.side-left');
    expect(side?.classList.contains('collapsed')).toBe(true);
    expect(side?.getAttribute('aria-hidden')).toBe('true');
    unmount();

    renderHarness(true);
    const shown = document.querySelector('.side-left');
    expect(shown?.classList.contains('collapsed')).toBe(false);
    expect(shown?.getAttribute('aria-hidden')).toBe('false');
  });
});
