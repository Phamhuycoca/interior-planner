import { create } from 'zustand';

/**
 * Danh sách vùng (tên vật liệu) của từng mô hình GLB, điền khi mô hình tải xong ở 3D.
 * Khóa là tham chiếu mô hình của module (module.model).
 */
interface RegionState {
  byModel: Record<string, string[]>;
  setRegions: (modelRef: string, names: string[]) => void;
}

export const useModelRegions = create<RegionState>()((set, get) => ({
  byModel: {},
  setRegions: (modelRef, names) => {
    if ((get().byModel[modelRef] ?? []).join('\u0000') === names.join('\u0000')) return; // không đổi: khỏi vẽ lại
    set((s) => ({ byModel: { ...s.byModel, [modelRef]: names } }));
  },
}));
