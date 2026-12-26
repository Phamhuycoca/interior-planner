import { useEffect, useState } from 'react';
import { getModel } from '../catalog/assets/modelDb';
import { modelKey } from '../catalog/customModules';

const cache = new Map<string, Promise<string | null>>();

/** URL dùng được cho loader: đường dẫn thường giữ nguyên; 'idb:...' đọc từ IndexedDB thành blob URL. */
function resolve(ref: string): Promise<string | null> {
  if (!ref.startsWith('idb:')) return Promise.resolve(ref);
  let p = cache.get(ref);
  if (!p) {
    const key = modelKey(ref);
    p = key
      ? getModel(key).then((blob) => (blob ? URL.createObjectURL(blob) : null)).catch(() => null)
      : Promise.resolve(null);
    cache.set(ref, p);
  }
  return p;
}

/** null khi không có mô hình, đang tải, hoặc không tìm thấy file (khi đó hiển thị khối hộp). */
export function useModelUrl(ref?: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (ref) resolve(ref).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [ref]);
  return ref ? url : null;
}
