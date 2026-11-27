import { beforeEach, describe, expect, it } from 'vitest';
import { useLayout } from './layoutStore';

beforeEach(() => useLayout.setState({ leftVisible: true, rightVisible: true }));

describe('useLayout', () => {
  it('ẩn/hiện từng bên độc lập', () => {
    useLayout.getState().toggleLeft();
    expect(useLayout.getState()).toMatchObject({ leftVisible: false, rightVisible: true });
    useLayout.getState().toggleRight();
    expect(useLayout.getState()).toMatchObject({ leftVisible: false, rightVisible: false });
    useLayout.getState().toggleLeft();
    expect(useLayout.getState()).toMatchObject({ leftVisible: true, rightVisible: false });
  });

  it('dữ liệu đã lưu hỏng thì quay về mặc định là hiện cả hai', async () => {
    const opts = useLayout.persist.getOptions();
    const merged = opts.merge!({ leftVisible: 'x', rightVisible: 5 }, useLayout.getState());
    expect(merged).toMatchObject({ leftVisible: true, rightVisible: true });
    expect(opts.merge!({ leftVisible: false }, useLayout.getState())).toMatchObject({ leftVisible: false, rightVisible: true });
    expect(opts.merge!(undefined, useLayout.getState())).toMatchObject({ leftVisible: true, rightVisible: true });
  });
});
