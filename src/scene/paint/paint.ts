import { isHexColor, normalizeHex } from './palette';
import type { CatalogModule, Placement, RoomPaint } from '../types';

/** Một vùng có thể tô màu của module. */
export interface Region {
  id: string;
  name: string;
}

export const MAX_REGIONS = 30;
/** Tên vùng an toàn: chữ, số, khoảng trắng, _ . - ( ). Cũng dùng cho tên vật liệu của mô hình GLB. */
export const REGION_RE = /^[\p{L}\p{N}_ .\-()]{1,40}$/u;
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);

export const isRegionId = (v: unknown): v is string =>
  typeof v === 'string' && REGION_RE.test(v) && !FORBIDDEN.has(v.trim());

export const BOX_REGIONS: Region[] = [
  { id: 'body', name: 'Thân' },
  { id: 'front', name: 'Mặt trước' },
  { id: 'top', name: 'Mặt trên' },
  { id: 'base', name: 'Chân đế' },
];
export const DOOR_REGIONS: Region[] = [
  { id: 'leaf', name: 'Cánh cửa' },
  { id: 'frame', name: 'Khung cửa' },
];
export const WINDOW_REGIONS: Region[] = [
  { id: 'frame', name: 'Khung' },
  { id: 'glass', name: 'Kính' },
];
export const PERSON_REGIONS: Region[] = [
  { id: 'shirt', name: 'Áo' },
  { id: 'pants', name: 'Quần' },
  { id: 'skin', name: 'Da' },
];

/**
 * Các vùng tô màu được của một module đang đặt trong phòng.
 * Mô hình GLB: mỗi vật liệu là một vùng (danh sách `glbRegions` lấy sau khi mô hình tải xong ở 3D).
 */
export function regionsFor(item: Placement, mod?: CatalogModule, glbRegions: string[] = []): Region[] {
  if (item.kind === 'opening') {
    if (mod?.opening?.type === 'window') return WINDOW_REGIONS;
    return mod?.opening?.style === 'open' ? [DOOR_REGIONS[1]] : DOOR_REGIONS; // lối đi không cánh chỉ có khung
  }
  if (item.kind === 'person') return PERSON_REGIONS;
  if (mod?.model) return glbRegions.map((n) => ({ id: n, name: n }));
  return mod?.texture ? BOX_REGIONS.filter((r) => r.id !== 'front') : BOX_REGIONS; // mặt trước đã có ảnh
}

/** Màu của một vùng: màu tô riêng > màu `fallback` (đã gồm màu cả module / mặc định). */
export const regionColor = (item: Pick<Placement, 'paint'>, region: string, fallback: string): string =>
  item.paint?.[region] ?? fallback;

/** Làm sạch dữ liệu `paint` đọc từ file/localStorage: chỉ giữ cặp (tên vùng hợp lệ, màu hex). */
export function sanitizePaint(v: unknown): Record<string, string> | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, MAX_REGIONS)) {
    if (isRegionId(k) && isHexColor(val)) out[k] = normalizeHex(val);
  }
  return Object.keys(out).length ? out : undefined;
}

export function sanitizeRoomPaint(v: unknown, wallCount: number): RoomPaint | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const out: RoomPaint = {};
  if (isHexColor(o.floor)) out.floor = normalizeHex(o.floor);
  if (isHexColor(o.wall)) out.wall = normalizeHex(o.wall);
  if (typeof o.walls === 'object' && o.walls !== null && !Array.isArray(o.walls)) {
    const walls: Record<string, string> = {};
    for (const [k, val] of Object.entries(o.walls as Record<string, unknown>)) {
      if (/^\d{1,4}$/.test(k) && Number(k) < wallCount && isHexColor(val)) walls[k] = normalizeHex(val);
    }
    if (Object.keys(walls).length) out.walls = walls;
  }
  return Object.keys(out).length ? out : undefined;
}
