import type { RoomLayout, Vec2 } from './types';

/** Sinh đa giác sàn từ tham số. Thêm layout mới = thêm một nhánh `kind` + một hàm dựng ở đây. */

export const MIN_ROOM = 1500;
export const MAX_ROOM = 30000;
export const MIN_NOTCH = 500; // phần khuyết tối thiểu
export const MIN_LEG = 1000; // bề rộng tối thiểu của phần phòng còn lại

type Range = [number, number];

export function layoutLimits(l: RoomLayout): { width: Range; depth: Range; notchWidth?: Range; notchDepth?: Range } {
  const minW = l.kind === 'U' ? 2 * MIN_LEG + MIN_NOTCH : MIN_ROOM;
  const width: Range = [minW, MAX_ROOM];
  const depth: Range = [MIN_ROOM, MAX_ROOM];
  if (l.kind === 'rect') return { width, depth };
  const w = clamp(l.width, ...width);
  const d = clamp(l.depth, ...depth);
  return {
    width,
    depth,
    notchWidth: [MIN_NOTCH, w - (l.kind === 'U' ? 2 * MIN_LEG : MIN_LEG)],
    notchDepth: [MIN_NOTCH, d - MIN_LEG],
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function normalizeLayout(l: RoomLayout): RoomLayout {
  const lim = layoutLimits(l);
  const width = Math.round(clamp(l.width, ...lim.width));
  const depth = Math.round(clamp(l.depth, ...lim.depth));
  if (l.kind === 'rect') return { kind: 'rect', width, depth };
  const nl = layoutLimits({ ...l, width, depth });
  const notchWidth = Math.round(clamp(l.notchWidth, ...nl.notchWidth!));
  const notchDepth = Math.round(clamp(l.notchDepth, ...nl.notchDepth!));
  return { ...l, width, depth, notchWidth, notchDepth };
}

function mirror(points: Vec2[], w: number, d: number, mx: boolean, my: boolean): Vec2[] {
  const out = points.map((p) => ({ x: mx ? w - p.x : p.x, y: my ? d - p.y : p.y }));
  return mx !== my ? out.reverse() : out; // lật một trục đảo chiều đi vòng -> đảo lại cho đúng chiều kim đồng hồ
}

/** Đa giác theo chiều kim đồng hồ (y hướng xuống), tường song song trục. */
export function buildRoomPoints(layout: RoomLayout): Vec2[] {
  const l = normalizeLayout(layout);
  const { width: W, depth: D } = l;
  if (l.kind === 'rect') {
    return [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: D }, { x: 0, y: D }];
  }
  if (l.kind === 'L') {
    const { notchWidth: nw, notchDepth: nd } = l;
    const base = [ // khuyết góc dưới phải
      { x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: D - nd },
      { x: W - nw, y: D - nd }, { x: W - nw, y: D }, { x: 0, y: D },
    ];
    return mirror(base, W, D, l.corner === 'tl' || l.corner === 'bl', l.corner === 'tl' || l.corner === 'tr');
  }
  const { notchWidth: nw, notchDepth: nd } = l;
  const a = (W - nw) / 2;
  const base = [ // khe lõm phía trên, ở giữa
    { x: 0, y: 0 }, { x: a, y: 0 }, { x: a, y: nd }, { x: a + nw, y: nd },
    { x: a + nw, y: 0 }, { x: W, y: 0 }, { x: W, y: D }, { x: 0, y: D },
  ];
  return mirror(base, W, D, false, l.opening === 'bottom');
}

export interface RoomTemplate {
  id: string;
  name: string;
  layout: RoomLayout;
  height: number;
}

export const ROOM_TEMPLATES: RoomTemplate[] = [
  { id: 'bedroom', name: 'Phòng ngủ', height: 2700, layout: { kind: 'rect', width: 4000, depth: 3500 } },
  { id: 'living', name: 'Phòng khách', height: 2700, layout: { kind: 'rect', width: 5500, depth: 4000 } },
  { id: 'kitchen', name: 'Bếp', height: 2700, layout: { kind: 'rect', width: 3500, depth: 2500 } },
  { id: 'narrow', name: 'Phòng hẹp dài', height: 2700, layout: { kind: 'rect', width: 5000, depth: 2200 } },
  {
    id: 'l-room', name: 'Phòng chữ L', height: 2700,
    layout: { kind: 'L', width: 6000, depth: 5000, notchWidth: 2500, notchDepth: 2000, corner: 'br' },
  },
  {
    id: 'l-open', name: 'Khách + bếp chữ L', height: 2700,
    layout: { kind: 'L', width: 7000, depth: 5000, notchWidth: 3000, notchDepth: 2500, corner: 'tr' },
  },
  {
    id: 'u-room', name: 'Phòng chữ U', height: 2700,
    layout: { kind: 'U', width: 6000, depth: 5000, notchWidth: 2000, notchDepth: 2000, opening: 'top' },
  },
];
