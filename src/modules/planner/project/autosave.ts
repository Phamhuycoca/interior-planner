import { useUi } from '../ui/store';
import { cleanProjectName, useProject } from './project';
import { useScene } from '../scene/store';
import type { Scene } from '../scene/types';
import { parseScene } from '../templates/userTemplates';

export const DRAFT_KEY = 'interior-planner:draft';
export const DRAFT_VERSION = 1;

/** Kho khóa-giá trị tối thiểu (localStorage hoặc bản giả khi test). */
export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** localStorage có thể bị chặn hoặc đầy: không để lỗi làm hỏng ứng dụng, chỉ báo cho người dùng. */
export const browserKV: KV = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      useUi.getState().showToast('Không tự lưu được bản nháp (bộ nhớ trình duyệt đầy hoặc bị chặn). Hãy lưu dự án ra file.');
    }
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* bỏ qua */
    }
  },
};

export function saveDraft(kv: KV, name: string, scene: Scene): void {
  kv.setItem(DRAFT_KEY, JSON.stringify({ version: DRAFT_VERSION, name, savedAt: Date.now(), scene }));
}

/** Đọc bản nháp; hỏng/quá mới/phòng sai thì trả null (không bao giờ ném lỗi). */
export function loadDraft(kv: KV): { name: string; scene: Scene } | null {
  const raw = kv.getItem(DRAFT_KEY);
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (typeof o !== 'object' || o === null || typeof o.version !== 'number' || o.version > DRAFT_VERSION) return null;
    const scene = parseScene(o.scene);
    return scene ? { name: typeof o.name === 'string' ? cleanProjectName(o.name) : '', scene } : null;
  } catch {
    return null;
  }
}

/** Khôi phục bản nháp vào ứng dụng (gọi một lần lúc khởi động, trước khi bật tự lưu). Trả về true nếu có khôi phục. */
export function restoreDraft(kv: KV = browserKV): boolean {
  const d = loadDraft(kv);
  if (!d) return false;
  useScene.getState().load(d.scene);
  useScene.temporal.getState().clear();
  useProject.getState().setName(d.name);
  return true;
}

/**
 * Tự lưu bản nháp sau mỗi thay đổi (gom lại, mặc định 800 ms), và lưu ngay khi đóng/ẩn tab.
 * Trả về hàm tắt tự lưu.
 */
export function startAutosave(kv: KV = browserKV, delayMs = 800): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let dirty = false;
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!dirty) return;
    dirty = false;
    saveDraft(kv, useProject.getState().name, useScene.getState().scene);
  };
  const schedule = () => {
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(flush, delayMs);
  };
  const offScene = useScene.subscribe((s, prev) => {
    if (s.scene !== prev.scene) schedule();
  });
  const offName = useProject.subscribe((s, prev) => {
    if (s.name !== prev.name) schedule();
  });
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
  }
  return () => {
    offScene();
    offName();
    clearTimeout(timer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    }
  };
}
