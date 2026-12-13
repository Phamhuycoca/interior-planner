import { create } from 'zustand';

export type ViewMode = '2d' | '3d' | 'split';

interface UiState {
  toast: { id: number; text: string } | null;
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
  fitNonce: number;
  paintMode: boolean; // chế độ Tô màu: bấm vào từng phần trong 3D để tô
  paintColor: string;
  paintTool: 'brush' | 'eraser';
  paintRegion: string | null; // vùng đang chọn của module (để panel và 3D đồng bộ)
  setPaintMode: (on: boolean) => void;
  setPaintColor: (hex: string) => void;
  setPaintTool: (t: 'brush' | 'eraser') => void;
  setPaintRegion: (r: string | null) => void;
  alignWalls: boolean; // tự xoay song song và sát tường (kể cả tường xiên) khi kéo module
  setAlignWalls: (on: boolean) => void;
  roomEdit: boolean; // chế độ sửa hình dạng phòng và vách ngăn trên 2D
  selVertex: number | null;
  selPartition: string | null;
  setRoomEdit: (on: boolean) => void;
  selectVertex: (i: number | null) => void;
  selectPartition: (id: string | null) => void;
  showToast: (msg: string) => void;
  requestFit: () => void;
}

export const useUi = create<UiState>()((set) => ({
  toast: null,
  viewMode: 'split',
  setViewMode: (viewMode) => set({ viewMode }),
  fitNonce: 0,
  paintMode: false,
  paintColor: '#b88a5a',
  paintTool: 'brush',
  paintRegion: null,
  // bật Tô màu: cần 3D nên từ chế độ chỉ-2D chuyển sang 2D + 3D; tắt chế độ sửa phòng để khỏi tranh thao tác
  setPaintMode: (on) =>
    set((s) => ({
      paintMode: on,
      ...(on ? { roomEdit: false, selVertex: null, selPartition: null, viewMode: s.viewMode === '2d' ? ('split' as ViewMode) : s.viewMode } : {}),
    })),
  setPaintColor: (paintColor) => set({ paintColor, paintTool: 'brush' }),
  setPaintTool: (paintTool) => set({ paintTool }),
  setPaintRegion: (paintRegion) => set({ paintRegion }),
  alignWalls: true,
  setAlignWalls: (alignWalls) => set({ alignWalls }),
  roomEdit: false,
  selVertex: null,
  selPartition: null,
  setRoomEdit: (roomEdit) => set(roomEdit ? { roomEdit, paintMode: false } : { roomEdit, selVertex: null, selPartition: null }),
  selectVertex: (selVertex) => set({ selVertex, selPartition: null }),
  selectPartition: (selPartition) => set({ selPartition, selVertex: null }),
  // Hiển thị do <ToastBridge /> đảm nhiệm (antd message). id tăng dần để cùng một nội dung vẫn báo lại được.
  showToast: (text) => set((s) => ({ toast: { id: (s.toast?.id ?? 0) + 1, text } })),
  requestFit: () => set((s) => ({ fitNonce: s.fitNonce + 1 })),
}));
