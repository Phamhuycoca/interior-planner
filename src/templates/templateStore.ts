import { nanoid } from 'nanoid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '../shared/safeStorage';
import { MAX_TEMPLATES, parseTemplates, type UserTemplate } from './userTemplates';

interface TemplateState {
  templates: UserTemplate[];
  add: (t: UserTemplate) => boolean; // false nếu đã đủ số lượng tối đa
  remove: (id: string) => void;
  importFrom: (raw: unknown) => number; // trả về số mẫu nhập được
}

export const useTemplates = create<TemplateState>()(
  persist(
    (set, get) => ({
      templates: [],
      add: (t) => {
        if (get().templates.length >= MAX_TEMPLATES) return false;
        set((s) => ({ templates: [t, ...s.templates] }));
        return true;
      },
      remove: (id) => set((s) => ({ templates: s.templates.filter((t) => t.id !== id) })),
      importFrom: (raw) => {
        const room = MAX_TEMPLATES - get().templates.length;
        const incoming = parseTemplates(raw)
          .slice(0, Math.max(0, room))
          .map((t) => ({ ...t, id: nanoid(8) })); // id mới, tránh trùng với mẫu đang có
        if (incoming.length) set((s) => ({ templates: [...incoming, ...s.templates] }));
        return incoming.length;
      },
    }),
    {
      name: 'interior-planner:templates',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ templates: s.templates }),
      // dữ liệu đọc từ localStorage cũng được kiểm tra lại
      merge: (persisted, current) => ({
        ...current,
        templates: parseTemplates((persisted as { templates?: unknown } | undefined)?.templates),
      }),
    },
  ),
);
