import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Konva from 'konva';
import { Layer, Line, Stage, Text } from 'react-konva';
import type { KonvaEventObject, Node } from 'konva/lib/Node';
import { useScene } from '../scene/store';
import { computeSnap, isPlacementValid, roomBounds, wallAngleBases, type Guide } from '../scene/geometry';
import {
  commitItemTransform, commitOutline, insertOutlineVertex, placeModule, updatePartition,
} from '../scene/actions';
import {
  moveVertex, nearestOnBoundary, outlineOf, roundOutline, snapVertex, validateOutline, validatePartition,
} from '../scene/roomShape';
import { DND_MIME, GRID, SNAP_PX } from '../scene/constants';
import type { OutlineVertex, Partition, Placement, Vec2 } from '../scene/types';
import { useCatalog } from '../catalog/useCatalog';
import { useUi } from '../ui/store';
import { useMedia } from '../ui/useMedia';
import { GridLines, type View } from './GridLines';
import { ItemShape } from './ItemShape';
import { pinchView, type PinchState } from './pinch';
import { RoomEditLayer } from './RoomEditLayer';
import { RotateHandle } from './RotateHandle';
import { paneClass } from '../ui/ViewPanes';
import { useElementSize } from './useElementSize';

// Cho phép sự kiện chạm thứ hai đến Stage trong lúc đang kéo một module (cần cho thao tác hai ngón)
Konva.hitOnDragEnabled = true;

const MIN_SCALE = 0.02;
const MAX_SCALE = 1.5;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface EditDraft {
  vertices?: OutlineVertex[]; // bản nháp khi đang kéo đỉnh phòng
  partitions?: Partition[]; // bản nháp khi đang kéo đầu vách
  valid: boolean;
  guides: Guide[];
}

interface DragState {
  id: string;
  x: number;
  y: number;
  rotation: number; // góc sau khi tự căn theo tường
  valid: boolean;
  guides: Guide[];
}

export function Canvas2D({ visible = true }: { visible?: boolean } = {}) {
  const room = useScene((s) => s.scene.room);
  const items = useScene((s) => s.scene.items);
  const selectedId = useScene((s) => s.selectedId);
  const select = useScene((s) => s.select);
  const updateItem = useScene((s) => s.updateItem);
  const fitNonce = useUi((s) => s.fitNonce);
  const roomEdit = useUi((s) => s.roomEdit);
  const selVertex = useUi((s) => s.selVertex);
  const selPartition = useUi((s) => s.selPartition);
  const coarse = useMedia('(pointer: coarse)');
  const { byId } = useCatalog();

  const [wrapRef, size] = useElementSize<HTMLDivElement>();
  const [view, setView] = useState<View>({ scale: 0.1, x: 0, y: 0 });
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null); // bản sao đồng bộ, tránh closure cũ lúc dragEnd
  const pinchRef = useRef<PinchState | null>(null);
  const pinchingRef = useRef(false);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [rotDraft, setRotDraft] = useState<{ id: string; rotation: number; valid: boolean } | null>(null);
  const rotDraftRef = useRef<{ id: string; rotation: number; valid: boolean } | null>(null);
  const draftRef = useRef<EditDraft | null>(null);

  const bounds = useMemo(() => roomBounds(room), [room]);
  const baseVertices = useMemo(() => outlineOf(room), [room]);
  const hasSize = size.width > 0 && size.height > 0;

  const fit = useCallback(() => {
    if (!hasSize) return;
    const pad = 80;
    const bw = bounds.maxX - bounds.minX;
    const bh = bounds.maxY - bounds.minY;
    const scale = clamp(Math.min((size.width - pad * 2) / bw, (size.height - pad * 2) / bh), MIN_SCALE, MAX_SCALE);
    setView({
      scale,
      x: (size.width - bw * scale) / 2 - bounds.minX * scale,
      y: (size.height - bh * scale) / 2 - bounds.minY * scale,
    });
  }, [bounds, size.width, size.height, hasSize]);

  // Tự căn giữa khi có kích thước, khi phòng đổi kích thước, hoặc bấm nút "Vừa khung"
  const fitRef = useRef(fit);
  fitRef.current = fit;
  const boundsKey = `${bounds.maxX - bounds.minX}x${bounds.maxY - bounds.minY}`;
  const roomEditRef = useRef(roomEdit);
  roomEditRef.current = roomEdit;
  const lastNonce = useRef(fitNonce);
  const fitted = useRef(false);
  useEffect(() => {
    const requested = lastNonce.current !== fitNonce;
    lastNonce.current = fitNonce;
    if (roomEditRef.current && !requested && fitted.current) return; // đang chỉnh phòng: không để khung nhìn tự nhảy
    fitRef.current();
    if (hasSize) fitted.current = true;
  }, [boundsKey, hasSize, fitNonce]);

  // Đổi chế độ xem làm khung 2D rộng/hẹp lại: căn lại khung nhìn MỘT lần khi kích thước mới đã ổn định (không căn từng khung hình)
  const viewMode = useUi((s) => s.viewMode);
  const prevMode = useRef(viewMode);
  const pendingFit = useRef(false);
  useEffect(() => {
    if (prevMode.current === viewMode) return;
    prevMode.current = viewMode;
    pendingFit.current = true;
    const t = setTimeout(() => (pendingFit.current = false), 800); // kích thước không đổi thì bỏ yêu cầu, tránh căn lại bất ngờ về sau
    return () => clearTimeout(t);
  }, [viewMode]);
  useEffect(() => {
    if (pendingFit.current && visible && hasSize) {
      pendingFit.current = false;
      fitRef.current();
    }
  }, [size.width, size.height, visible, hasSize]);

  const validity = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const it of items) m.set(it.id, isPlacementValid(it, room, items));
    return m;
  }, [items, room]);

  const threshold = SNAP_PX / view.scale;
  const baseParts = room.partitions ?? [];

  // ----- chỉnh phòng: bản nháp khi kéo, chỉ ghi vào scene khi thả (một mốc undo) -----
  const handleVertexMove = (i: number, pos: Vec2): Vec2 => {
    const snapped = snapVertex(pos, baseVertices.filter((_, k) => k !== i), GRID, threshold);
    const vertices = moveVertex(baseVertices, i, snapped);
    const next: EditDraft = { vertices, valid: validateOutline(vertices) === null, guides: snapped.guides };
    draftRef.current = next;
    setDraft(next);
    return { x: snapped.x, y: snapped.y };
  };

  const handleVertexCommit = (): boolean => {
    const d = draftRef.current;
    draftRef.current = null;
    setDraft(null);
    return d?.vertices ? commitOutline(d.vertices) : false; // sai thì commitOutline tự báo lỗi
  };

  const handlePartitionMove = (id: string, end: 'a' | 'b', pos: Vec2): Vec2 => {
    const cur = baseParts.find((w) => w.id === id);
    if (!cur) return pos;
    const refs = [
      ...baseVertices,
      cur[end === 'a' ? 'b' : 'a'], // đầu còn lại: để vách thẳng hàng ngang/dọc
      ...baseParts.filter((w) => w.id !== id).flatMap((w) => [w.a, w.b]),
    ];
    const snapped = snapVertex(pos, refs, GRID, threshold);
    const wall = nearestOnBoundary(snapped, room.points);
    const pt = wall && wall.dist <= threshold ? { x: Math.round(wall.point.x), y: Math.round(wall.point.y) } : snapped; // dính vào tường
    const partitions = baseParts.map((w) => (w.id === id ? { ...w, [end]: { x: pt.x, y: pt.y } } : w));
    const moved = partitions.find((w) => w.id === id)!;
    const next: EditDraft = { partitions, valid: validatePartition(moved, room) === null, guides: snapped.guides };
    draftRef.current = next;
    setDraft(next);
    return { x: pt.x, y: pt.y };
  };

  const handlePartitionCommit = (id: string, end: 'a' | 'b'): boolean => {
    const d = draftRef.current;
    draftRef.current = null;
    setDraft(null);
    const moved = d?.partitions?.find((w) => w.id === id);
    if (!moved) return false;
    return updatePartition(id, end === 'a' ? { a: moved.a } : { b: moved.b });
  };

  // ----- tay nắm xoay: bản nháp khi kéo, ghi vào scene khi thả -----
  const selectedItem = items.find((i) => i.id === selectedId) ?? null;
  const wallBases = useMemo(
    () => (selectedItem ? wallAngleBases(room, { x: selectedItem.x, y: selectedItem.y }, 2500) : []),
    [room, selectedItem?.x, selectedItem?.y], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const handleRotatePreview = (rotation: number) => {
    if (!selectedItem) return;
    const next = {
      id: selectedItem.id,
      rotation,
      valid: isPlacementValid({ ...selectedItem, rotation }, room, items),
    };
    rotDraftRef.current = next;
    setRotDraft(next);
  };

  const handleRotateCommit = () => {
    const d = rotDraftRef.current;
    rotDraftRef.current = null;
    setRotDraft(null);
    if (d) commitItemTransform(d.id, { x: selectedItem?.x ?? 0, y: selectedItem?.y ?? 0, rotation: d.rotation });
  };

  const clearSelection = () => {
    select(null);
    if (roomEditRef.current) useUi.getState().selectVertex(null);
  };

  const handleDragMove = (item: Placement, node: Node) => {
    if (pinchingRef.current) {
      // ngón thứ hai chạm vào: đây là thao tác zoom, không phải kéo module
      node.stopDrag();
      node.position({ x: item.x, y: item.y });
      dragRef.current = null;
      setDrag(null);
      return;
    }
    const { scene } = useScene.getState();
    const snapped = computeSnap({ ...item, x: node.x(), y: node.y() }, scene.room, scene.items, {
      grid: GRID,
      threshold,
      alignWalls: useUi.getState().alignWalls,
    });
    node.position({ x: snapped.x, y: snapped.y });
    const next: DragState = {
      id: item.id,
      x: snapped.x,
      y: snapped.y,
      rotation: snapped.rotation,
      guides: snapped.guides,
      valid: isPlacementValid({ ...item, x: snapped.x, y: snapped.y, rotation: snapped.rotation }, scene.room, scene.items),
    };
    dragRef.current = next;
    setDrag(next);
  };

  const handleDragEnd = (item: Placement, node: Node) => {
    const d = dragRef.current;
    if (d && d.id === item.id && d.valid) {
      updateItem(item.id, { x: d.x, y: d.y, rotation: d.rotation }); // một mốc undo cho cả lần kéo (kể cả góc tự căn)
    } else {
      node.position({ x: item.x, y: item.y }); // vị trí sai -> trả về chỗ cũ
      if (d && !d.valid) useUi.getState().showToast('Vị trí không hợp lệ (va chạm hoặc ra ngoài phòng)');
    }
    dragRef.current = null;
    setDrag(null);
  };

  const onTouchMove = (e: KonvaEventObject<TouchEvent>) => {
    const t1 = e.evt.touches[0];
    const t2 = e.evt.touches[1];
    if (!t1 || !t2) return;
    e.evt.preventDefault();
    const stage = e.target.getStage();
    if (!stage) return;
    pinchingRef.current = true;
    if (stage.isDragging()) stage.stopDrag(); // thay logic kéo của Stage bằng logic hai ngón
    const rect = stage.container().getBoundingClientRect();
    const a = { x: t1.clientX - rect.left, y: t1.clientY - rect.top };
    const b = { x: t2.clientX - rect.left, y: t2.clientY - rect.top };
    const next: PinchState = {
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      dist: Math.hypot(a.x - b.x, a.y - b.y),
    };
    const prev = pinchRef.current;
    pinchRef.current = next;
    if (prev) setView((v) => pinchView(v, prev, next, MIN_SCALE, MAX_SCALE));
  };

  const onTouchEnd = (e: KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length < 2) {
      pinchRef.current = null;
      pinchingRef.current = false;
    }
  };

  const onWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    const factor = e.evt.deltaY < 0 ? 1.1 : 1 / 1.1;
    const scale = clamp(view.scale * factor, MIN_SCALE, MAX_SCALE);
    const wx = (pointer.x - view.x) / view.scale;
    const wy = (pointer.y - view.y) / view.scale;
    setView({ scale, x: pointer.x - wx * scale, y: pointer.y - wy * scale });
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const m = byId.get(e.dataTransfer.getData(DND_MIME));
    const el = wrapRef.current;
    if (!m || !el) return;
    const r = el.getBoundingClientRect();
    placeModule(
      m,
      { x: (e.clientX - r.left - view.x) / view.scale, y: (e.clientY - r.top - view.y) / view.scale },
      threshold,
    );
  };

  // vùng nhìn thấy (mm) để vẽ đường guide dài hết khung
  const vx0 = -view.x / view.scale;
  const vx1 = (size.width - view.x) / view.scale;
  const vy0 = -view.y / view.scale;
  const vy1 = (size.height - view.y) / view.scale;

  const pts = draft?.vertices ? roundOutline(draft.vertices) : room.points;
  const shownVertices = draft?.vertices ?? baseVertices;
  const shownParts = draft?.partitions ?? baseParts;
  // nhãn kích thước theo cạnh gốc (không theo từng đoạn của cung bo góc)
  const labelPts: Vec2[] = draft?.vertices ?? (room.layout?.kind === 'poly' ? room.layout.vertices : room.points);
  const invalidDraft = draft !== null && !draft.valid;
  const fontSize = 12 / view.scale;

  return (
    <div
      ref={wrapRef}
      className={paneClass(visible)}
      aria-hidden={!visible}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      {roomEdit && (
        <div className="edit-hint" role="status">
          Đang sửa phòng: kéo ● để đổi hình, bấm ⊕ giữa cạnh để thêm đỉnh, chọn đỉnh/vách rồi nhấn Delete để xóa. Esc để thoát.
        </div>
      )}
      {hasSize && (
        <Stage
          width={size.width}
          height={size.height}
          x={view.x}
          y={view.y}
          scaleX={view.scale}
          scaleY={view.scale}
          draggable
          onWheel={onWheel}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onDragEnd={(e) => {
            if (pinchingRef.current) return;
            if (e.target === e.target.getStage()) setView((v) => ({ ...v, x: e.target.x(), y: e.target.y() }));
          }}
          onMouseDown={(e) => {
            if (e.target === e.target.getStage()) clearSelection();
          }}
          onTouchStart={(e) => {
            if (e.target === e.target.getStage()) clearSelection();
          }}
        >
          <Layer listening={false}>
            <GridLines view={view} size={size} />
          </Layer>

          <Layer listening={false}>
            <Line
              points={pts.flatMap((p) => [p.x, p.y])}
              closed
              fill="#ffffff"
              stroke={invalidDraft ? '#dc2626' : '#374151'}
              strokeWidth={4}
              strokeScaleEnabled={false}
              lineJoin="miter"
            />
            {shownParts.map((w) => (
              <Line
                key={w.id}
                points={[w.a.x, w.a.y, w.b.x, w.b.y]}
                stroke={roomEdit && w.id === selPartition ? '#f59e0b' : '#475569'}
                strokeWidth={w.thickness}
                lineCap="butt"
              />
            ))}
            {labelPts.map((a, i) => {
              const b = labelPts[(i + 1) % labelPts.length];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy);
              if (len === 0) return null;
              const off = 20 / view.scale; // đẩy nhãn ra ngoài tường
              const nx = (dy / len) * off;
              const ny = (-dx / len) * off;
              const tw = 120 / view.scale;
              return (
                <Text
                  key={i}
                  x={(a.x + b.x) / 2 + nx - tw / 2}
                  y={(a.y + b.y) / 2 + ny - fontSize / 2}
                  width={tw}
                  align="center"
                  text={`${(len / 1000).toFixed(2)} m`}
                  fontSize={fontSize}
                  fill="#475569"
                />
              );
            })}
          </Layer>

          <Layer listening={!roomEdit} opacity={roomEdit ? 0.45 : 1}>
            {items.map((it) => {
              const dragging = drag?.id === it.id;
              const rotating = rotDraft?.id === it.id;
              return (
                <ItemShape
                  key={it.id}
                  item={it}
                  name={byId.get(it.moduleId)?.name ?? it.moduleId}
                  module={byId.get(it.moduleId)}
                  selected={it.id === selectedId}
                  valid={dragging ? drag.valid : rotating ? rotDraft.valid : (validity.get(it.id) ?? true)}
                  scale={view.scale}
                  rotation={dragging ? drag.rotation : rotating ? rotDraft.rotation : it.rotation}
                  onSelect={select}
                  onDragMove={handleDragMove}
                  onDragEnd={handleDragEnd}
                />
              );
            })}
          </Layer>

          {!roomEdit && selectedItem && selectedItem.kind !== 'opening' && !drag && ( // cửa nằm trên tường nên không có tay nắm xoay
            <Layer>
              <RotateHandle
                item={selectedItem}
                rotation={rotDraft?.id === selectedItem.id ? rotDraft.rotation : selectedItem.rotation}
                scale={view.scale}
                handlePx={coarse ? 12 : 8}
                wallBases={wallBases}
                onPreview={handleRotatePreview}
                onCommit={handleRotateCommit}
              />
            </Layer>
          )}

          {roomEdit && (
            <Layer>
              <RoomEditLayer
                vertices={shownVertices}
                partitions={shownParts}
                scale={view.scale}
                handlePx={coarse ? 12 : 8}
                selVertex={selVertex}
                selPartition={selPartition}
                onSelectVertex={(i) => useUi.getState().selectVertex(i)}
                onSelectPartition={(id) => useUi.getState().selectPartition(id)}
                onVertexMove={handleVertexMove}
                onVertexCommit={handleVertexCommit}
                onInsert={(i) => {
                  if (insertOutlineVertex(i)) useUi.getState().selectVertex(i + 1);
                }}
                onPartitionMove={handlePartitionMove}
                onPartitionCommit={handlePartitionCommit}
              />
            </Layer>
          )}

          <Layer listening={false}>
            {(drag?.guides ?? draft?.guides)?.map((g, i) => (
              <Line
                key={i}
                points={g.axis === 'x' ? [g.value, vy0, g.value, vy1] : [vx0, g.value, vx1, g.value]}
                stroke="#f43f5e"
                strokeWidth={1}
                strokeScaleEnabled={false}
                dash={[4, 4]}
              />
            ))}
          </Layer>
        </Stage>
      )}
    </div>
  );
}
