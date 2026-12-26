import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '../../shared/safeStorage';

interface LayoutState {
  leftVisible: boolean; // thư viện module
  rightVisible: boolean; // thuộc tính
  toggleLeft: () => void;
  toggleRight: () => void;
}

/** Trạng thái ẩn/hiện hai panel khi màn hình đủ rộng. Được nhớ cho lần mở sau. */
export const useLayout = create<LayoutState>()(
  persist(
    (set) => ({
      leftVisible: true,
      rightVisible: true,
      toggleLeft: () => set((s) => ({ leftVisible: !s.leftVisible })),
      toggleRight: () => set((s) => ({ rightVisible: !s.rightVisible })),
    }),
    {
      name: 'interior-planner:layout',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ leftVisible: s.leftVisible, rightVisible: s.rightVisible }),
      merge: (persisted, current) => {
        const p = persisted as Partial<Pick<LayoutState, 'leftVisible' | 'rightVisible'>> | undefined;
        return {
          ...current,
          leftVisible: typeof p?.leftVisible === 'boolean' ? p.leftVisible : true,
          rightVisible: typeof p?.rightVisible === 'boolean' ? p.rightVisible : true,
        };
      },
    },
  ),
);
