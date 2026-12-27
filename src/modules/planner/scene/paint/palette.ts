export interface Swatch {
  name: string;
  hex: string;
}

/** Bảng màu gợi ý cho nội thất (gỗ, trung tính, màu nhấn). */
export const SWATCHES: Swatch[] = [
  { name: 'Trắng', hex: '#f5f5f4' },
  { name: 'Kem', hex: '#e7dcc8' },
  { name: 'Gỗ sáng', hex: '#d6b48a' },
  { name: 'Gỗ sồi', hex: '#b88a5a' },
  { name: 'Gỗ óc chó', hex: '#6b4a2f' },
  { name: 'Xám nhạt', hex: '#cbd5e1' },
  { name: 'Xám', hex: '#94a3b8' },
  { name: 'Xám đậm', hex: '#475569' },
  { name: 'Đen', hex: '#1f2937' },
  { name: 'Xanh navy', hex: '#1e3a8a' },
  { name: 'Xanh ngọc', hex: '#0f766e' },
  { name: 'Xanh lá', hex: '#65a30d' },
  { name: 'Vàng', hex: '#eab308' },
  { name: 'Cam đất', hex: '#c2410c' },
  { name: 'Đỏ', hex: '#b91c1c' },
  { name: 'Hồng', hex: '#f9a8d4' },
  { name: 'Tím', hex: '#7c3aed' },
];

export const HEX_RE = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (v: unknown): v is string => typeof v === 'string' && HEX_RE.test(v);
/** Chuẩn hóa về chữ thường để so sánh/lưu nhất quán. */
export const normalizeHex = (hex: string) => hex.toLowerCase();

/** Trộn màu với trắng: amount = 0 giữ nguyên, 1 ra trắng. Dùng cho nền ô nội thất trên mặt bằng 2D. */
export function tint(hex: string, amount: number): string {
  const a = Math.min(1, Math.max(0, amount));
  const ch = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    return Math.round(v + (255 - v) * a)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

/** Làm tối màu: amount = 0 giữ nguyên, 1 ra đen. Dùng để mặt trước hơi tối hơn thân khi chưa tô riêng. */
export function shade(hex: string, amount: number): string {
  const a = Math.min(1, Math.max(0, amount));
  const ch = (i: number) =>
    Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 - a))
      .toString(16)
      .padStart(2, '0');
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

/** Màu mặc định của các bề mặt phòng. */
export const DEFAULT_FLOOR = '#e8dfd2';
export const DEFAULT_WALL = '#f5f5f4';
export const DEFAULT_PARTITION = '#e7e5e4';
