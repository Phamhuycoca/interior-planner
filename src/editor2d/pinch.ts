export interface PinchView {
  scale: number; // px / mm
  x: number;
  y: number;
}
export interface PinchState {
  center: { x: number; y: number };
  dist: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Zoom + kéo bằng hai ngón: điểm của mặt bằng đang nằm dưới tâm hai ngón ở lần trước
 * phải nằm dưới tâm hai ngón ở lần này. Hai ngón chụm/giãn thì đổi tỉ lệ, tâm dời thì kéo khung nhìn.
 */
export function pinchView(view: PinchView, prev: PinchState, next: PinchState, minScale: number, maxScale: number): PinchView {
  if (prev.dist <= 0 || next.dist <= 0) return view;
  const scale = clamp((view.scale * next.dist) / prev.dist, minScale, maxScale);
  const wx = (prev.center.x - view.x) / view.scale;
  const wy = (prev.center.y - view.y) / view.scale;
  return { scale, x: next.center.x - wx * scale, y: next.center.y - wy * scale };
}
