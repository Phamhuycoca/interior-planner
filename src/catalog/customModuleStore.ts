import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CatalogModule } from '../scene/types';
import { safeStorage } from '../shared/safeStorage';
import { MAX_CUSTOM, parseCustomModules } from './customModules';

interface ModuleState {
  modules: CatalogModule[];
  add: (m: CatalogModule) => boolean; // false nếu đã đủ số lượng tối đa
  update: (m: CatalogModule) => void;
  remove: (id: string) => void;
  importFrom: (raw: unknown) => number; // gộp theo id (trùng id thì ghi đè), trả về số module nhận được
  addMissing: (list: CatalogModule[]) => number; // chỉ thêm module chưa có (theo id), không ghi đè bản của người dùng
}

export const useCustomModules = create<ModuleState>()(
  persist(
    (set, get) => ({
      modules: [],
      add: (m) => {
        if (get().modules.length >= MAX_CUSTOM) return false;
        set((s) => ({ modules: [...s.modules, m] }));
        return true;
      },
      update: (m) => set((s) => ({ modules: s.modules.map((x) => (x.id === m.id ? m : x)) })),
      remove: (id) => set((s) => ({ modules: s.modules.filter((m) => m.id !== id) })),
      addMissing: (list) => {
        const merged = [...get().modules];
        let added = 0;
        for (const m of list) {
          if (merged.some((x) => x.id === m.id) || merged.length >= MAX_CUSTOM) continue;
          merged.push(m);
          added++;
        }
        if (added) set({ modules: merged });
        return added;
      },
      importFrom: (raw) => {
        const merged = [...get().modules];
        let applied = 0;
        for (const m of parseCustomModules(raw)) {
          const i = merged.findIndex((x) => x.id === m.id);
          if (i >= 0) merged[i] = m;
          else if (merged.length < MAX_CUSTOM) merged.push(m);
          else continue;
          applied++;
        }
        if (applied) set({ modules: merged });
        return applied;
      },
    }),
    {
      name: 'interior-planner:modules',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ modules: s.modules }),
      merge: (persisted, current) => ({
        ...current,
        modules: parseCustomModules((persisted as { modules?: unknown } | undefined)?.modules, true),
      }),
    },
  ),
);
