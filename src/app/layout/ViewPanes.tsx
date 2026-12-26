import { useRef, type ReactNode } from 'react';
import type { ViewMode } from '../../ui/store';

/** Class của một khung hiển thị (2D/3D): khung ẩn thu về 0 bằng hiệu ứng thay vì bị gỡ khỏi trang. */
export const paneClass = (visible: boolean, ...extra: (string | false | undefined)[]) =>
  ['canvas-wrap', !visible && 'pane-hidden', ...extra].filter(Boolean).join(' ');

interface Props {
  mode: ViewMode;
  render2d: (visible: boolean) => ReactNode;
  render3d: (visible: boolean) => ReactNode;
}

/**
 * Hai khung 2D và 3D. Mỗi khung chỉ được dựng khi cần lần đầu, sau đó **giữ nguyên** (chỉ ẩn/hiện bằng CSS):
 * đổi chế độ xem không còn phải hủy rồi tạo lại ngữ cảnh WebGL của 3D hay sân khấu Konva của 2D,
 * nên chuyển chế độ tức thì và mượt. Khung chưa từng cần đến (ví dụ 3D khi chỉ dùng 2D) thì không tốn tài nguyên.
 */
export function ViewPanes({ mode, render2d, render3d }: Props) {
  const show2d = mode !== '3d';
  const show3d = mode !== '2d';
  const seen = useRef({ two: false, three: false });
  if (show2d) seen.current.two = true; // ghi nhận "đã từng hiện": idempotent nên an toàn khi React render lặp
  if (show3d) seen.current.three = true;
  return (
    <div className="views" data-mode={mode}>
      {seen.current.two && <Slot key="2d">{render2d(show2d)}</Slot>}
      {seen.current.three && <Slot key="3d">{render3d(show3d)}</Slot>}
    </div>
  );
}

/** Bọc để mỗi khung giữ chỗ cố định (không bị React dựng lại khi khung kia xuất hiện). */
const Slot = ({ children }: { children: ReactNode }) => <>{children}</>;
