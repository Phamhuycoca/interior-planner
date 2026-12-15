import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Kích thước của một phần tử (theo ResizeObserver) cho canvas.
 *  - Lần đo đầu áp dụng ngay.
 *  - Các lần sau được gom lại (mặc định 90 ms): lúc khung đang trượt khi đổi chế độ xem hay kéo cạnh cửa sổ,
 *    canvas không bị đổi kích thước và vẽ lại ở từng khung hình, chỉ đổi một lần khi kích thước đã ổn định.
 *  - Kích thước ~0 (khung đang ẩn) bị bỏ qua: canvas giữ kích thước cũ để không bị hủy rồi dựng lại khi hiện lại.
 */
export function useElementSize<T extends HTMLElement>(debounceMs = 90) {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let applied = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const apply = (width: number, height: number) => {
      applied = true;
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width < 2 || height < 2) return;
      clearTimeout(timer);
      if (!applied) apply(width, height);
      else timer = setTimeout(() => apply(width, height), debounceMs);
    });
    ro.observe(el);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
    };
  }, [debounceMs]);
  return [ref, size] as const;
}
