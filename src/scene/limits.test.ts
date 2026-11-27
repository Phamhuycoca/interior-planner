import { describe, expect, it } from 'vitest';
import { itemLimits } from './limits';
import type { CatalogModule } from './types';

const mod: CatalogModule = {
  id: 'w', name: 'Tủ áo', category: 'x', mount: 'floor', price: 1,
  size: { width: 1200, depth: 600, height: 2200 },
  limits: { width: [600, 2400], height: [1800, 2600] },
};

describe('itemLimits', () => {
  it('dùng giới hạn của catalog, mặc định khi thiếu', () => {
    const l = itemLimits(mod, { height: 2200, elevation: 0 }, 2700);
    expect(l.width).toEqual([600, 2400]);
    expect(l.depth).toEqual([100, 6000]);
    expect(l.height).toEqual([1800, 2600]);
  });
  it('không vượt trần phòng', () => {
    const l = itemLimits(mod, { height: 2200, elevation: 0 }, 2400);
    expect(l.height).toEqual([1800, 2400]);
    expect(itemLimits(undefined, { height: 700, elevation: 1400 }, 2700).elevation).toEqual([0, 2000]);
  });
});
