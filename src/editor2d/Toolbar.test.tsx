// @vitest-environment jsdom
import { App as AntApp, ConfigProvider } from 'antd';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Toolbar } from './Toolbar';

const mount = (props: Partial<React.ComponentProps<typeof Toolbar>> = {}) => {
  const onToggleLeft = vi.fn();
  const onToggleRight = vi.fn();
  render(
    <ConfigProvider>
      <AntApp>
        <Toolbar wide leftActive rightActive={false} onToggleLeft={onToggleLeft} onToggleRight={onToggleRight} {...props} />
      </AntApp>
    </ConfigProvider>,
  );
  return { onToggleLeft, onToggleRight };
};
afterEach(cleanup);

describe('Toolbar: nút ẩn/hiện hai panel', () => {
  it('màn hình rộng: hai nút phản ánh trạng thái đang hiện/ẩn và gọi đúng hàm', () => {
    const { onToggleLeft, onToggleRight } = mount({ leftActive: true, rightActive: false });
    const left = screen.getByRole('button', { name: 'Ẩn hoặc hiện thư viện module' });
    const right = screen.getByRole('button', { name: 'Ẩn hoặc hiện thuộc tính' });
    expect(left.getAttribute('aria-pressed')).toBe('true');
    expect(right.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(left);
    fireEvent.click(right);
    expect(onToggleLeft).toHaveBeenCalledTimes(1);
    expect(onToggleRight).toHaveBeenCalledTimes(1);
  });

  it('màn hình hẹp: nút mở ngăn kéo, không có trạng thái bật/tắt', () => {
    const { onToggleLeft } = mount({ wide: false, leftActive: false, rightActive: false });
    const left = screen.getByRole('button', { name: 'Mở thư viện module' });
    expect(left.getAttribute('aria-pressed')).toBeNull();
    fireEvent.click(left);
    expect(onToggleLeft).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Mở thuộc tính' })).toBeTruthy();
  });
});
