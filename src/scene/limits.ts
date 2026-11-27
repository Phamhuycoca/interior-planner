import type { CatalogModule, Placement } from './types';

type Range = [number, number];

export interface ItemLimits {
  width: Range;
  depth: Range;
  height: Range;
  elevation: Range;
}

/** Dải kích thước cho phép của một module đã đặt (mm): theo catalog, và không vượt trần phòng. */
export function itemLimits(
  module: CatalogModule | undefined,
  item: Pick<Placement, 'height' | 'elevation'>,
  roomHeight: number,
): ItemLimits {
  const L = module?.limits;
  const maxH = Math.max(50, roomHeight - item.elevation);
  return {
    width: L?.width ?? [100, 6000],
    depth: L?.depth ?? [100, 6000],
    height: [Math.min(L?.height?.[0] ?? 50, maxH), Math.min(L?.height?.[1] ?? 3000, maxH)],
    elevation: [0, Math.max(0, roomHeight - item.height)],
  };
}
