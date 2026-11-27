import { create } from 'zustand';

export type ViewMode = '2d' | '3d' | 'split';

interface UiState {
  toast: { id: number; text: string } | null;
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
  fitNonce: number;
  showToast: (msg: string) => void;
  requestFit: () => void;
}

export const useUi = create<UiState>()((set) => ({
  toast: null,
  viewMode: 'split',
  setViewMode: (viewMode) => set({ viewMode }),
  fitNonce: 0,
  // Hiển thị do <ToastBridge /> đảm nhiệm (antd message). id tăng dần để cùng một nội dung vẫn báo lại được.
  showToast: (text) => set((s) => ({ toast: { id: (s.toast?.id ?? 0) + 1, text } })),
  requestFit: () => set((s) => ({ fitNonce: s.fitNonce + 1 })),
}));
