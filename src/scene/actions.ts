import { nanoid } from 'nanoid';
import { useScene } from './store';
import { useUi } from '../ui/store';
import { GRID } from './constants';
import { computeSnap, findFreeSpot, footprint, isPlacementValid, normalizeRotation } from './geometry';
import { findModule } from '../catalog/useCatalog';
import { buildRoomPoints, normalizeLayout } from './roomTemplates';
import type { CatalogModule, Placement, Room, RoomLayout, Vec2 } from './types';
import type { UserTemplate } from './userTemplates';

export function createPlacement(m: CatalogModule, at: Vec2): Placement {
  return {
    id: nanoid(8),
    moduleId: m.id,
    x: at.x,
    y: at.y,
    rotation: 0,
    ...m.size,
    elevation: m.defaultElevation ?? (m.mount === 'wall' ? 900 : 0),
    materials: {},
  };
}

/** Đặt module vào scene tại vị trí gần `at` nhất còn trống. Trả về false nếu hết chỗ. */
export function placeModule(m: CatalogModule, at: Vec2, threshold: number): boolean {
  const { scene, addItem } = useScene.getState();
  const base = createPlacement(m, at);
  const snapped = computeSnap(base, scene.room, scene.items, { grid: GRID, threshold });
  const spot = findFreeSpot({ ...base, x: snapped.x, y: snapped.y }, scene.room, scene.items);
  if (!spot) {
    useUi.getState().showToast('Không còn chỗ trống cho module này');
    return false;
  }
  addItem({ ...base, ...spot });
  return true;
}

export function rotateSelected(): void {
  const { scene, selectedId, updateItem } = useScene.getState();
  const it = scene.items.find((i) => i.id === selectedId);
  if (!it) return;
  const next = { ...it, rotation: normalizeRotation(it.rotation + 90) };
  const spot = findFreeSpot(next, scene.room, scene.items);
  if (!spot) {
    useUi.getState().showToast('Không đủ chỗ để xoay');
    return;
  }
  updateItem(it.id, { rotation: next.rotation, x: spot.x, y: spot.y });
}

export function removeSelected(): void {
  const { selectedId, removeItem } = useScene.getState();
  if (selectedId) removeItem(selectedId);
}

export const undo = () => useScene.temporal.getState().undo();
export const redo = () => useScene.temporal.getState().redo();

/**
 * Đặt phòng mới. Module nằm ngoài phòng hoặc va chạm được dời tới chỗ trống gần nhất;
 * module nào hết chỗ thì giữ nguyên (tô đỏ). Toàn bộ là MỘT mốc undo.
 */
function applyRoom(room: Room): { moved: number; stuck: number } {
  const { scene, setRoom } = useScene.getState();
  const placed: Placement[] = [];
  let moved = 0;
  let stuck = 0;
  for (const it of scene.items) {
    let cur = it;
    if (!isPlacementValid(cur, room, placed)) {
      const spot = findFreeSpot(cur, room, placed);
      if (spot) {
        cur = { ...cur, ...spot };
        moved++;
      } else {
        stuck++;
      }
    }
    placed.push(cur);
  }
  setRoom(room, placed);
  return { moved, stuck };
}

const relocationNote = ({ moved, stuck }: { moved: number; stuck: number }) =>
  stuck > 0
    ? `${stuck} module chưa có chỗ trong phòng mới (đang tô đỏ)`
    : moved > 0
      ? `Đã dời ${moved} module vào trong phòng`
      : '';

export function applyRoomLayout(layout: RoomLayout, height?: number): void {
  const { scene } = useScene.getState();
  const norm = normalizeLayout(layout);
  const points = buildRoomPoints(norm);
  const result = applyRoom({
    ...scene.room,
    layout: norm,
    points,
    height: height ?? scene.room.height,
    openings: points.length === scene.room.points.length ? scene.room.openings : [],
  });
  const note = relocationNote(result);
  if (note) useUi.getState().showToast(note);
}

/** Áp dụng mẫu của người dùng. Mẫu có nội thất thì thay toàn bộ; mẫu chỉ có phòng thì giữ nội thất hiện tại. */
export function applyUserTemplate(t: UserTemplate): void {
  const { setRoom, select } = useScene.getState();
  const room: Room = JSON.parse(JSON.stringify(t.room));
  let message: string;

  if (t.items.length === 0) {
    const note = relocationNote(applyRoom(room));
    message = `Đã áp dụng mẫu "${t.name}"${note ? ` · ${note}` : ''}`;
  } else {
    const known = t.items.filter((i) => findModule(i.moduleId));
    const dropped = t.items.length - known.length;
    setRoom(room, known.map((i) => ({ ...i, id: nanoid(8) })));
    message = `Đã áp dụng mẫu "${t.name}"${dropped ? ` · bỏ ${dropped} module không còn trong catalog` : ''} (Ctrl+Z để hoàn tác)`;
  }
  select(null);
  useUi.getState().showToast(message);
}

export type SizePatch = Partial<Pick<Placement, 'width' | 'depth' | 'height' | 'elevation'>>;

/**
 * Đổi kích thước module. Nếu mặt bằng đổi, tìm chỗ trống gần nhất quanh vị trí cũ;
 * nếu chỉ đổi cao/độ cao treo mà gây va chạm thì từ chối (không tự dời ngang).
 */
export function resizeItem(id: string, patch: SizePatch): boolean {
  const { scene, updateItem } = useScene.getState();
  const it = scene.items.find((i) => i.id === id);
  if (!it) return false;
  const next = { ...it, ...patch };
  const toast = useUi.getState().showToast;

  if (next.elevation + next.height > scene.room.height) {
    toast('Vượt chiều cao trần phòng');
    return false;
  }
  const before = footprint(it);
  const after = footprint(next);
  const footprintChanged = before.w !== after.w || before.d !== after.d;

  if (!footprintChanged) {
    if (!isPlacementValid(next, scene.room, scene.items)) {
      toast('Kích thước này gây va chạm');
      return false;
    }
    updateItem(id, patch);
    return true;
  }
  const spot = findFreeSpot(next, scene.room, scene.items);
  if (!spot) {
    toast('Không đủ chỗ cho kích thước này');
    return false;
  }
  updateItem(id, { ...patch, ...spot });
  return true;
}
