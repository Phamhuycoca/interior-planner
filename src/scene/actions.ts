import { nanoid } from 'nanoid';
import { useScene } from './store';
import { useUi } from '../ui/store';
import { GRID } from './constants';
import {
  alignToWall, computeSnap, findFreeSpot, footprint, frontOf, hostOf, isPlacementValid, normalizeRotation, roomBounds,
  rotationForFront,
  alignToWall, computeSnap, findFreeSpot, footprint, frontOf, hostOf, isPlacementValid, normalizeRotation, roomBounds,
  rotationForFront,
} from './geometry';
import { findModule } from '../catalog/useCatalog';
import { isHexColor, normalizeHex } from './palette';
import { isRegionId, MAX_REGIONS } from './paint';
import { buildRoomPoints, normalizeLayout, validateLayout, type RoomTemplate } from './roomTemplates';
import {
  DEFAULT_THICKNESS, insertVertex, longestChord, MAX_PARTITIONS, MIN_PARTITION, outlineOf, partitionLength,
  removeVertex, setEdgeLength, validatePartition,
} from './roomShape';
import type { CatalogModule, OutlineVertex, Partition, Placement, Room, RoomLayout, Vec2 } from './types';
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
    ...(m.kind ? { kind: m.kind } : {}),
    ...(m.kind === 'opening' && m.opening?.type === 'door' && (m.opening.style === 'swing' || m.opening.style === 'double')
      ? m.opening.style === 'double'
        ? { swing: 'double' as const }
        : { swing: 'single' as const, hinge: 'left' as const }
      : {}),
    ...(m.kind ? { kind: m.kind } : {}),
    ...(m.kind === 'opening' && m.opening?.type === 'door' && (m.opening.style === 'swing' || m.opening.style === 'double')
      ? m.opening.style === 'double'
        ? { swing: 'double' as const }
        : { swing: 'single' as const, hinge: 'left' as const }
      : {}),
  };
}

/** Đặt module vào scene tại vị trí gần `at` nhất còn trống. Trả về false nếu hết chỗ. */
export function placeModule(m: CatalogModule, at: Vec2, threshold: number): boolean {
  const { scene, addItem } = useScene.getState();
  const base = createPlacement(m, at);
  const snapped = computeSnap(base, scene.room, scene.items, {
    grid: GRID,
    threshold,
    alignWalls: useUi.getState().alignWalls,
  });
  const placed = { ...base, x: snapped.x, y: snapped.y, rotation: snapped.rotation }; // thả gần tường xiên thì tự song song tường
  const spot = findFreeSpot(placed, scene.room, scene.items);
  if (!spot) {
    useUi.getState().showToast(m.kind === 'opening' ? 'Không còn chỗ trên tường cho cửa này' : 'Không còn chỗ trống cho module này');
    useUi.getState().showToast(m.kind === 'opening' ? 'Không còn chỗ trên tường cho cửa này' : 'Không còn chỗ trống cho module này');
    return false;
  }
  addItem({ ...placed, ...spot });
  return true;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Đặt góc xoay cho module (độ, bất kỳ). 'relocate': nếu góc mới làm chạm tường/module khác thì dời tới chỗ trống
 * gần nhất; 'strict': từ chối (dùng khi kéo tay nắm xoay: sai thì giữ nguyên góc cũ).
 */
export function setItemRotation(id: string, deg: number, mode: 'relocate' | 'strict' = 'relocate'): boolean {
  const { scene, updateItem } = useScene.getState();
  const it = scene.items.find((i) => i.id === id);
  if (!it) return false;
  const toast = useUi.getState().showToast;
  if (it.kind === 'opening') {
    toast('Cửa nằm trên tường nên không xoay tự do, chỉ lật mặt được');
    return false;
  }
  if (it.kind === 'opening') {
    toast('Cửa nằm trên tường nên không xoay tự do, chỉ lật mặt được');
    return false;
  }
  const next = { ...it, rotation: round2(normalizeRotation(deg)) };
  if (mode === 'strict') {
    if (!isPlacementValid(next, scene.room, scene.items)) {
      toast('Góc này làm module chạm tường hoặc module khác');
      return false;
    }
    updateItem(id, { rotation: next.rotation });
    return true;
  }
  const spot = findFreeSpot(next, scene.room, scene.items);
  if (!spot) {
    toast('Không đủ chỗ để xoay');
    return false;
  }
  updateItem(id, { rotation: next.rotation, x: spot.x, y: spot.y });
  return true;
}

export function rotateSelectedBy(delta: number): void {
  const { scene, selectedId } = useScene.getState();
  const it = scene.items.find((i) => i.id === selectedId);
  if (!it) return;
  if (it.kind === 'opening') flipOpening(it.id); // phím R với cửa = lật mặt
  else setItemRotation(it.id, it.rotation + delta);
  if (!it) return;
  if (it.kind === 'opening') flipOpening(it.id); // phím R với cửa = lật mặt
  else setItemRotation(it.id, it.rotation + delta);
}

export const rotateSelected = () => rotateSelectedBy(90);

/** Ghi vị trí + góc xoay mới (kéo thả, kéo tay nắm xoay). Không hợp lệ thì từ chối. Một mốc hoàn tác. */
export function commitItemTransform(id: string, t: { x: number; y: number; rotation: number }): boolean {
  const { scene, updateItem } = useScene.getState();
  const it = scene.items.find((i) => i.id === id);
  if (!it) return false;
  const next = { ...it, x: t.x, y: t.y, rotation: round2(normalizeRotation(t.rotation)) };
  if (!isPlacementValid(next, scene.room, scene.items)) {
    useUi.getState().showToast('Vị trí không hợp lệ (va chạm hoặc ra ngoài phòng)');
    return false;
  }
  updateItem(id, { x: next.x, y: next.y, rotation: next.rotation });
  return true;
}

/** Căn module đang chọn song song và sát bức tường (hoặc vách) gần nhất, trong tầm 2 m. */
export function alignSelectedToWall(): boolean {
  const { scene, selectedId } = useScene.getState();
  const it = scene.items.find((i) => i.id === selectedId);
  if (!it) return false;
  const toast = useUi.getState().showToast;
  if (it.kind) {
    toast(it.kind === 'opening' ? 'Cửa luôn nằm trên tường' : 'Không áp dụng cho người');
    return false;
  }
  if (it.kind) {
    toast(it.kind === 'opening' ? 'Cửa luôn nằm trên tường' : 'Không áp dụng cho người');
    return false;
  }
  const al = alignToWall(it, scene.room, 2000);
  if (!al) {
    toast('Không có tường nào gần module này');
    return false;
  }
  return commitItemTransform(it.id, { x: al.x, y: al.y, rotation: al.rotation });
}

/** Lật mặt cửa: cánh mở sang phía ngược lại (trong <-> ngoài, hoặc hai bên vách). Chạm đồ đạc thì từ chối. */
export function flipOpening(id: string): boolean {
  const { scene, updateItem } = useScene.getState();
  const it = scene.items.find((i) => i.id === id);
  if (!it || it.kind !== 'opening') return false;
  const next = { ...it, rotation: round2(normalizeRotation(it.rotation + 180)), flip: !it.flip };
  if (!isPlacementValid(next, scene.room, scene.items)) {
    useUi.getState().showToast('Lật mặt làm cánh cửa chạm đồ đạc');
    return false;
  }
  updateItem(id, { rotation: next.rotation, flip: next.flip || undefined });
  return true;
}

/** Đổi bản lề cửa 1 cánh sang phía đối diện. */
export function toggleHinge(id: string): boolean {
  const { scene, updateItem } = useScene.getState();
  const it = scene.items.find((i) => i.id === id);
  if (!it || it.kind !== 'opening' || it.swing !== 'single') return false;
  const next = { ...it, hinge: it.hinge === 'right' ? ('left' as const) : ('right' as const) };
  if (!isPlacementValid(next, scene.room, scene.items)) {
    useUi.getState().showToast('Đổi bản lề làm cánh cửa chạm đồ đạc');
    return false;
  }
  updateItem(id, { hinge: next.hinge });
  return true;
}

/** Đặt màu riêng cho một module (hex #rrggbb); `undefined` = quay về màu mặc định. */
export function setItemColor(id: string, color: string | undefined): boolean {
  if (color !== undefined && !isHexColor(color)) {
    useUi.getState().showToast('Màu không hợp lệ');
    return false;
  }
  const { scene, updateItem } = useScene.getState();
  const it = scene.items.find((i) => i.id === id);
  if (!it) return false;
  const next = color === undefined ? undefined : normalizeHex(color);
  if (it.color === next && !it.paint) return true;
  updateItem(id, { color: next, paint: undefined }); // đổi cả module thì bỏ màu từng vùng đã tô
  return true;
}

/** Đặt cùng một màu cho mọi module cùng loại trong phòng. Trả về số module được đổi. Một mốc hoàn tác. */
export function setModuleColor(moduleId: string, color: string | undefined): number {
  if (color !== undefined && !isHexColor(color)) {
    useUi.getState().showToast('Màu không hợp lệ');
    return 0;
  }
  const { scene, updateMany } = useScene.getState();
  const ids = scene.items.filter((i) => i.moduleId === moduleId).map((i) => i.id);
  if (ids.length === 0) return 0;
  updateMany(ids, { color: color === undefined ? undefined : normalizeHex(color), paint: undefined });
  return ids.length;
}

/** Tô màu một vùng của module (hex); `undefined` = tẩy màu vùng đó (trở về màu chung của module). */
export function paintItemRegion(id: string, region: string, color: string | undefined): boolean {
  const toast = useUi.getState().showToast;
  if (!isRegionId(region)) {
    toast('Vùng tô màu không hợp lệ');
    return false;
  }
  if (color !== undefined && !isHexColor(color)) {
    toast('Màu không hợp lệ');
    return false;
  }
  const { scene, updateItem } = useScene.getState();
  const it = scene.items.find((i) => i.id === id);
  if (!it) return false;
  const cur: Record<string, string> = { ...(it.paint ?? {}) };
  if (color === undefined) delete cur[region];
  else {
    if (!(region in cur) && Object.keys(cur).length >= MAX_REGIONS) {
      toast(`Tối đa ${MAX_REGIONS} vùng màu cho một module`);
      return false;
    }
    cur[region] = normalizeHex(color);
  }
  const next = Object.keys(cur).length ? cur : undefined;
  if (JSON.stringify(next ?? null) === JSON.stringify(it.paint ?? null)) return true; // không đổi gì: không tạo mốc hoàn tác
  updateItem(id, { paint: next });
  return true;
}

/** Bỏ toàn bộ màu từng vùng của một module (giữ màu chung nếu có). */
export function clearItemPaint(id: string): boolean {
  const it = useScene.getState().scene.items.find((i) => i.id === id);
  if (!it) return false;
  if (!it.paint) return true;
  useScene.getState().updateItem(id, { paint: undefined });
  return true;
}

export type RoomRegion =
  | { kind: 'floor' }
  | { kind: 'walls' } // mọi tường
  | { kind: 'wall'; index: number } // một bức tường theo chỉ số cạnh
  | { kind: 'partition'; id: string };

const dropEmpty = <T extends object>(o: T): T | undefined => (Object.values(o).some((v) => v !== undefined) ? o : undefined);

/** Tô màu sàn, tường hoặc vách ngăn. `undefined` = tẩy. Một mốc hoàn tác, không dời nội thất. */
export function paintRoomRegion(region: RoomRegion, color: string | undefined): boolean {
  const toast = useUi.getState().showToast;
  if (color !== undefined && !isHexColor(color)) {
    toast('Màu không hợp lệ');
    return false;
  }
  const { scene, setRoom } = useScene.getState();
  const room = scene.room;
  const c = color === undefined ? undefined : normalizeHex(color);
  let next: Room;

  if (region.kind === 'partition') {
    const w = (room.partitions ?? []).find((p) => p.id === region.id);
    if (!w) return false;
    if (w.color === c) return true;
    next = { ...room, partitions: (room.partitions ?? []).map((p) => (p.id === region.id ? { ...p, color: c } : p)) };
  } else {
    const paint = { ...(room.paint ?? {}) };
    if (region.kind === 'floor') paint.floor = c;
    else if (region.kind === 'walls') {
      paint.wall = c;
      paint.walls = undefined; // sơn cả phòng thì bỏ màu riêng từng tường
    } else {
      if (!Number.isInteger(region.index) || region.index < 0 || region.index >= room.points.length) return false;
      const walls = { ...(paint.walls ?? {}) };
      if (c === undefined) delete walls[String(region.index)];
      else walls[String(region.index)] = c;
      paint.walls = Object.keys(walls).length ? walls : undefined;
    }
    const cleaned = dropEmpty(paint);
    if (JSON.stringify(cleaned ?? null) === JSON.stringify(room.paint ?? null)) return true;
    const { paint: _old, ...rest } = room;
    next = cleaned ? { ...rest, paint: cleaned } : rest;
  }
  setRoom(next, scene.items);
  return true;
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
function applyRoom(roomIn: Room, itemsOverride?: Placement[]): { moved: number; stuck: number } {
  const { scene, setRoom } = useScene.getState();
  let room = roomIn;
  if (room.paint?.walls && room.points.length !== scene.room.points.length) {
    room = { ...room, paint: { ...room.paint, walls: undefined } }; // số cạnh đổi: chỉ số tường cũ không còn đúng
  }
  const placed: Placement[] = [];
  let moved = 0;
  let stuck = 0;
  for (const it of itemsOverride ?? scene.items) {
  for (const it of itemsOverride ?? scene.items) {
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

const withPartitions = (room: Room, partitions: Partition[]): Room => {
  const { partitions: _old, ...rest } = room;
  return partitions.length ? { ...rest, partitions } : rest;
};

const joinNotes = (...notes: (string | false | undefined)[]) => notes.filter(Boolean).join(' · ');

/**
 * Đổi hình dạng/kích thước phòng. Hình dạng sai (tự cắt, cạnh quá ngắn...) bị từ chối, trả về false.
 * Vách ngăn còn nằm trong phòng mới thì giữ, ngoài phòng thì bỏ.
 */
export function applyRoomLayout(layout: RoomLayout, height?: number): boolean {
  const { scene } = useScene.getState();
  const norm = normalizeLayout(layout);
  const err = validateLayout(norm);
  if (err) {
    useUi.getState().showToast(err);
    return false;
  }
  const points = buildRoomPoints(norm);
  const all = scene.room.partitions ?? [];
  const kept = all.filter((p) => validatePartition(p, { points }) === null);
  const result = applyRoom(
    withPartitions(
      {
        ...scene.room,
        layout: norm,
        points,
        height: height ?? scene.room.height,
        openings: points.length === scene.room.points.length ? scene.room.openings : [],
      },
      kept,
    ),
  );
  const note = joinNotes(relocationNote(result), kept.length < all.length && `Đã bỏ ${all.length - kept.length} vách ngăn nằm ngoài phòng mới`);
  if (note) useUi.getState().showToast(note);
  return true;
}

/** Áp dụng mẫu phòng có sẵn (kèm vách ngăn của mẫu, nếu có). */
export function applyRoomTemplate(t: RoomTemplate): void {
  const norm = normalizeLayout(t.layout);
  const points = buildRoomPoints(norm);
  const partitions = (t.partitions ?? []).map((p) => ({ ...p, id: nanoid(8) }));
  const result = applyRoom(
    withPartitions({ layout: norm, points, height: t.height, openings: [] }, partitions),
  );
  const note = relocationNote(result);
  if (note) useUi.getState().showToast(note);
}

// ---------- sửa hình phòng theo đỉnh ----------

/** Áp dụng danh sách đỉnh mới (phòng vẽ tự do). Phòng đang là mẫu tham số sẽ chuyển sang vẽ tự do. */
export function commitOutline(vertices: OutlineVertex[]): boolean {
  return applyRoomLayout({ kind: 'poly', vertices });
}

export function convertToPoly(): void {
  const { room } = useScene.getState().scene;
  if (room.layout?.kind !== 'poly') commitOutline(outlineOf(room));
}

export function insertOutlineVertex(edgeIndex: number): boolean {
  const vs = outlineOf(useScene.getState().scene.room);
  if (!vs[edgeIndex]) return false;
  return commitOutline(insertVertex(vs, edgeIndex));
}

export function removeOutlineVertex(i: number): boolean {
  const vs = outlineOf(useScene.getState().scene.room);
  if (vs.length <= 3) {
    useUi.getState().showToast('Phòng cần ít nhất 3 đỉnh');
    return false;
  }
  const ok = commitOutline(removeVertex(vs, i));
  if (ok) useUi.getState().selectVertex(null);
  return ok;
}

export function setOutlineVertex(i: number, patch: Partial<OutlineVertex>): boolean {
  const vs = outlineOf(useScene.getState().scene.room);
  if (!vs[i]) return false;
  return commitOutline(vs.map((v, k) => (k === i ? { ...v, ...patch } : v)));
}

export function setOutlineEdgeLength(i: number, length: number): boolean {
  const vs = outlineOf(useScene.getState().scene.room);
  if (!vs[i]) return false;
  return commitOutline(setEdgeLength(vs, i, length));
}

// ---------- vách ngăn ----------

const roundPt = (p: Vec2): Vec2 => ({ x: Math.round(p.x), y: Math.round(p.y) });

/** Cửa nằm trên vách `oldW` đi theo vách khi vách đổi vị trí/độ dài: giữ tỉ lệ vị trí và phía mở cánh. */
function carryOpenings(items: Placement[], oldRoom: Room, oldW: Partition, newW: Partition): Placement[] {
  const lenOld = partitionLength(oldW);
  const lenNew = partitionLength(newW);
  if (lenOld === 0 || lenNew === 0) return items;
  const dir = { x: (newW.b.x - newW.a.x) / lenNew, y: (newW.b.y - newW.a.y) / lenNew };
  const nNew = { x: -dir.y, y: dir.x };
  return items.map((o) => {
    if (o.kind !== 'opening' || lenNew < o.width) return o;
    const h = hostOf(o, oldRoom);
    if (!h || h.wall.id !== `p${oldW.id}`) return o;
    const f = frontOf(o.rotation);
    const side = f.x * h.wall.n.x + f.y * h.wall.n.y >= 0 ? 1 : -1; // mặt trước đang hướng về phía pháp tuyến nào
    const half = o.width / 2;
    const t = Math.min(lenNew - half, Math.max(half, (h.t / lenOld) * lenNew));
    return {
      ...o,
      x: Math.round(newW.a.x + dir.x * t),
      y: Math.round(newW.a.y + dir.y * t),
      rotation: rotationForFront({ x: nNew.x * side, y: nNew.y * side }),
    };
  });
}

/** Cửa nằm trên vách `oldW` đi theo vách khi vách đổi vị trí/độ dài: giữ tỉ lệ vị trí và phía mở cánh. */
function carryOpenings(items: Placement[], oldRoom: Room, oldW: Partition, newW: Partition): Placement[] {
  const lenOld = partitionLength(oldW);
  const lenNew = partitionLength(newW);
  if (lenOld === 0 || lenNew === 0) return items;
  const dir = { x: (newW.b.x - newW.a.x) / lenNew, y: (newW.b.y - newW.a.y) / lenNew };
  const nNew = { x: -dir.y, y: dir.x };
  return items.map((o) => {
    if (o.kind !== 'opening' || lenNew < o.width) return o;
    const h = hostOf(o, oldRoom);
    if (!h || h.wall.id !== `p${oldW.id}`) return o;
    const f = frontOf(o.rotation);
    const side = f.x * h.wall.n.x + f.y * h.wall.n.y >= 0 ? 1 : -1; // mặt trước đang hướng về phía pháp tuyến nào
    const half = o.width / 2;
    const t = Math.min(lenNew - half, Math.max(half, (h.t / lenOld) * lenNew));
    return {
      ...o,
      x: Math.round(newW.a.x + dir.x * t),
      y: Math.round(newW.a.y + dir.y * t),
      rotation: rotationForFront({ x: nNew.x * side, y: nNew.y * side }),
    };
  });
}

/** Thêm một vách ngang chia đôi phòng (từ tường này sang tường kia); sau đó kéo hai đầu để chỉnh. */
export function addPartition(): string | null {
  const { scene } = useScene.getState();
  const toast = useUi.getState().showToast;
  const existing = scene.room.partitions ?? [];
  if (existing.length >= MAX_PARTITIONS) {
    toast(`Tối đa ${MAX_PARTITIONS} vách ngăn`);
    return null;
  }
  const b = roomBounds(scene.room);
  const cy = (b.minY + b.maxY) / 2;
  let pick: { y: number; x1: number; x2: number } | null = null;
  for (const f of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3]) {
    const y = Math.round(cy + f * (b.maxY - b.minY));
    const chord = longestChord(scene.room.points, y);
    if (chord && chord.x2 - chord.x1 > MIN_PARTITION * 2) {
      pick = { y, x1: chord.x1, x2: chord.x2 };
      break;
    }
  }
  if (!pick) {
    toast('Không tìm được chỗ đặt vách ngăn');
    return null;
  }
  const p: Partition = {
    id: nanoid(8),
    a: roundPt({ x: pick.x1, y: pick.y }),
    b: roundPt({ x: pick.x2, y: pick.y }),
    thickness: DEFAULT_THICKNESS,
  };
  const err = validatePartition(p, scene.room);
  if (err) {
    toast(err);
    return null;
  }
  const note = relocationNote(applyRoom(withPartitions(scene.room, [...existing, p])));
  if (note) toast(note);
  useUi.getState().selectPartition(p.id);
  return p.id;
}

export type PartitionPatch = Partial<Omit<Partition, 'id'>>;

/** Sửa vách (đầu, độ dày, chiều cao). Sai thì từ chối và trả về false. Nội thất vướng vách được dời đi. */
export function updatePartition(id: string, patch: PartitionPatch): boolean {
  const { scene } = useScene.getState();
  const toast = useUi.getState().showToast;
  const cur = (scene.room.partitions ?? []).find((p) => p.id === id);
  if (!cur) return false;
  const next: Partition = {
    ...cur,
    ...patch,
    a: patch.a ? roundPt(patch.a) : cur.a,
    b: patch.b ? roundPt(patch.b) : cur.b,
    thickness: patch.thickness !== undefined ? Math.round(patch.thickness) : cur.thickness,
  };
  const err = validatePartition(next, scene.room);
  if (err) {
    toast(err);
    return false;
  }
  const result = applyRoom(
    withPartitions(scene.room, (scene.room.partitions ?? []).map((p) => (p.id === id ? next : p))),
    carryOpenings(scene.items, scene.room, cur, next), // cửa trên vách đi theo vách
    carryOpenings(scene.items, scene.room, cur, next), // cửa trên vách đi theo vách
  );
  const note = relocationNote(result);
  if (note) toast(note);
  return true;
}

/** Đổi chiều dài vách bằng cách dời đầu b dọc theo vách. */
export function setPartitionLength(id: string, length: number): boolean {
  const cur = (useScene.getState().scene.room.partitions ?? []).find((p) => p.id === id);
  const len = cur ? partitionLength(cur) : 0;
  if (!cur || len === 0) return false;
  const k = length / len;
  return updatePartition(id, { b: { x: cur.a.x + (cur.b.x - cur.a.x) * k, y: cur.a.y + (cur.b.y - cur.a.y) * k } });
}

export function removePartition(id: string): void {
  const { scene } = useScene.getState();
  const rest = (scene.room.partitions ?? []).filter((p) => p.id !== id);
  // cửa gắn trên vách bị xóa thì xóa theo (không để cửa "nhảy" sang bức tường khác)
  const keep = scene.items.filter((o) => !(o.kind === 'opening' && hostOf(o, scene.room)?.wall.id === `p${id}`));
  applyRoom(withPartitions(scene.room, rest), keep);
  if (keep.length < scene.items.length) useUi.getState().showToast(`Đã xóa ${scene.items.length - keep.length} cửa trên vách`);
  // cửa gắn trên vách bị xóa thì xóa theo (không để cửa "nhảy" sang bức tường khác)
  const keep = scene.items.filter((o) => !(o.kind === 'opening' && hostOf(o, scene.room)?.wall.id === `p${id}`));
  applyRoom(withPartitions(scene.room, rest), keep);
  if (keep.length < scene.items.length) useUi.getState().showToast(`Đã xóa ${scene.items.length - keep.length} cửa trên vách`);
  useUi.getState().selectPartition(null);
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
