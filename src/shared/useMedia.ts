import { useEffect, useState } from 'react';

export const WIDE_QUERY = '(min-width: 1100px)'; // đủ chỗ cho 2 panel cạnh canvas

/** Theo dõi media query; giá trị đầu đọc đồng bộ nên không bị nháy sai bố cục lần vẽ đầu. */
export function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}

/** Màn hình cảm ứng (con trỏ thô) thì dùng điều khiển lớn hơn cho dễ chạm. */
export function useControlSize(): 'small' | 'middle' {
  return useMedia('(pointer: coarse)') ? 'middle' : 'small';
}
