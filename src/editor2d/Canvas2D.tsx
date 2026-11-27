import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Konva from 'konva';
import { Layer, Line, Stage, Text } from 'react-konva';
import type { KonvaEventObject, Node } from 'konva/lib/Node';
import { useScene } from '../scene/store';
import { computeSnap, isPlacementValid, roomBounds, type Guide } from '../scene/geometry';
import { placeModule } from '../scene/actions';
import { DND_MIME, GRID, SNAP_PX } from '../scene/constants';
import type { Placement } from '../scene/types';
import { useCatalog } from '../catalog/useCatalog';
import { useUi } from '../ui/store';
import { GridLines, type View } from './GridLines';
import { ItemShape } from './ItemShape';
import { pinchView, type PinchState } from './pinch';
import { useElementSize } from './useElementSize';

// Cho phép sự kiện chạm thứ hai đến Stage trong lúc đang kéo một module (cần cho thao tác hai ngón)
Konva.hitOnDragEnabled = true;

const MIN_SCALE = 0.02;
const MAX_SCALE = 1.5;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface DragState {
  id: string;
  x: number;
  y: number;
  valid: boolean;
  guides: Guide[];
}

export function Canvas2D() {
  const room = useScene((s) => s.scene.room);
  const items = useScene((s) => s.scene.items);
  const selectedId = useScene((s) => s.selectedId);
  const select = useScene((s) => s.select);
  const updateItem = useScene((s) => s.updateItem);
  const fitNonce = useUi((s) => s.fitNonce);
  const { byId } = useCatalog();

  const [wrapRef, size] = useElementSize<HTMLDivElement>();
  const [view, setView] = useState<View>({ scale: 0.1, x: 0, y: 0 });
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null); // bản sao đồng bộ, tránh closure cũ lúc dragEnd
  const pinchRef = useRef<PinchState | null>(null);
  const pinchingRef = useRef(false);

  const bounds = useMemo(() => roomBounds(room), [room]);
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
  useEffect(() => {
    fitRef.current();
  }, [boundsKey, hasSize, fitNonce]);

  const validity = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const it of items) m.set(it.id, isPlacementValid(it, room, items));
    return m;
  }, [items, room]);

  const threshold = SNAP_PX / view.scale;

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
    });
    node.position({ x: snapped.x, y: snapped.y });
    const next: DragState = {
      id: item.id,
      x: snapped.x,
      y: snapped.y,
      guides: snapped.guides,
      valid: isPlacementValid({ ...item, x: snapped.x, y: snapped.y }, scene.room, scene.items),
    };
    dragRef.current = next;
    setDrag(next);
  };

  const handleDragEnd = (item: Placement, node: Node) => {
    const d = dragRef.current;
    if (d && d.id === item.id && d.valid) {
      updateItem(item.id, { x: d.x, y: d.y }); // một mốc undo cho cả lần kéo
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

  const pts = room.points;
  const fontSize = 12 / view.scale;

  return (
    <div
      ref={wrapRef}
      className="canvas-wrap"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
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
            if (e.target === e.target.getStage()) select(null);
          }}
          onTouchStart={(e) => {
            if (e.target === e.target.getStage()) select(null);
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
              stroke="#374151"
              strokeWidth={4}
              strokeScaleEnabled={false}
              lineJoin="miter"
            />
            {pts.map((a, i) => {
              const b = pts[(i + 1) % pts.length];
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

          <Layer>
            {items.map((it) => {
              const dragging = drag?.id === it.id;
              return (
                <ItemShape
                  key={it.id}
                  item={it}
                  name={byId.get(it.moduleId)?.name ?? it.moduleId}
                  selected={it.id === selectedId}
                  valid={dragging ? drag.valid : (validity.get(it.id) ?? true)}
                  scale={view.scale}
                  onSelect={select}
                  onDragMove={handleDragMove}
                  onDragEnd={handleDragEnd}
                />
              );
            })}
          </Layer>

          <Layer listening={false}>
            {drag?.guides.map((g, i) => (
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
