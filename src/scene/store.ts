import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { temporal } from 'zundo';
import type { Placement, Room, Scene } from './types';

interface SceneState {
  scene: Scene;
  selectedId: string | null;
  addItem: (item: Placement) => void;
  updateItem: (id: string, patch: Partial<Placement>) => void;
  updateMany: (ids: string[], patch: Partial<Placement>) => void; // nhiều module, một mốc hoàn tác
  removeItem: (id: string) => void;
  select: (id: string | null) => void;
  setRoom: (room: Room, items: Placement[]) => void; // đổi phòng + dời module trong một mốc undo
  load: (scene: Scene) => void;
}

export const emptyScene = (): Scene => ({
  version: 1,
  room: {
    layout: { kind: 'rect', width: 4000, depth: 3000 },
    points: [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }],
    height: 2700,
    openings: [],
  },
  items: [],
});

export const useScene = create<SceneState>()(
  temporal(
    immer((set) => ({
      scene: emptyScene(),
      selectedId: null,
      addItem: (item) =>
        set((s) => {
          s.scene.items.push(item);
          s.selectedId = item.id;
        }),
      updateItem: (id, patch) =>
        set((s) => {
          const it = s.scene.items.find((i) => i.id === id);
          if (it) Object.assign(it, patch);
        }),
      updateMany: (ids, patch) =>
        set((s) => {
          const set_ = new Set(ids);
          for (const it of s.scene.items) if (set_.has(it.id)) Object.assign(it, patch);
        }),
      removeItem: (id) =>
        set((s) => {
          s.scene.items = s.scene.items.filter((i) => i.id !== id);
          if (s.selectedId === id) s.selectedId = null;
        }),
      select: (id) =>
        set((s) => {
          s.selectedId = id;
        }),
      setRoom: (room, items) =>
        set((s) => {
          s.scene.room = room;
          s.scene.items = items;
        }),
      load: (scene) =>
        set((s) => {
          s.scene = scene;
          s.selectedId = null;
        }),
    })),
    {
      limit: 100,
      partialize: (s) => ({ scene: s.scene }), // undo/redo chỉ theo scene
      equality: (a, b) => a.scene === b.scene, // đổi selection không tạo mốc undo
    },
  ),
);
