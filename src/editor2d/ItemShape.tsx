import { Circle, Ellipse, Group, Line, Rect, Text } from 'react-konva';
import { Circle, Ellipse, Group, Line, Rect, Text } from 'react-konva';
import type { Node } from 'konva/lib/Node';
import { footprint } from '../scene/geometry';
import { tint } from '../scene/palette';
import type { CatalogModule, Placement } from '../scene/types';
import { doorLeaves } from './symbols';
import { tint } from '../scene/palette';
import type { CatalogModule, Placement } from '../scene/types';
import { doorLeaves } from './symbols';

interface Props {
  item: Placement;
  name: string;
  module?: CatalogModule;
  module?: CatalogModule;
  selected: boolean;
  valid: boolean;
  scale: number;
  rotation: number; // góc đang hiển thị (có thể là góc tạm khi kéo/xoay)
  onSelect: (id: string) => void;
  onDragMove: (item: Placement, node: Node) => void;
  onDragEnd: (item: Placement, node: Node) => void;
}

interface BodyProps {
  item: Placement;
  module?: CatalogModule;
  stroke: string;
  selected: boolean;
  valid: boolean;
}

/** Ký hiệu cửa đi / cửa sổ: xóa nét tường đoạn cửa, vẽ khung, cánh cửa và cung quét (hoặc kính cửa sổ). */
function OpeningSymbol({ item, module, stroke, selected, valid }: BodyProps) {
  const w = item.width;
  const t = item.depth;
  const kind = module?.opening;
  const lw = selected ? 2.5 : 1.5;
  const common = { stroke, strokeScaleEnabled: false, listening: false } as const;
  const leaves = item.swing ? doorLeaves(w, item.swing, item.hinge ?? 'left') : [];

  return (
    <>
      {/* vùng bấm/kéo, gồm cả vùng cánh cửa quét */}
      <Rect x={-w / 2} y={-t / 2} width={w} height={item.swing ? t / 2 + w : t} fill={!valid ? 'rgba(220,38,38,.12)' : 'rgba(0,0,0,0)'} />
      <Rect x={-w / 2} y={-t / 2} width={w} height={t} fill={!valid ? '#fecaca' : '#ffffff'} listening={false} />
      <Line points={[-w / 2, -t / 2, -w / 2, t / 2]} strokeWidth={lw} {...common} />
      <Line points={[w / 2, -t / 2, w / 2, t / 2]} strokeWidth={lw} {...common} />

      {kind?.type === 'window' ? (
        <>
          <Line points={[-w / 2, -t / 6, w / 2, -t / 6]} strokeWidth={1} {...common} />
          <Line points={[-w / 2, t / 6, w / 2, t / 6]} strokeWidth={1} {...common} />
          {kind.style === 'sliding' && <Line points={[0, -t / 2, 0, t / 2]} strokeWidth={1} {...common} />}
        </>
      ) : kind?.style === 'sliding' ? (
        <>
          <Rect x={-w / 2} y={-t / 3} width={w * 0.55} height={t / 3} strokeWidth={1} fill="#e2e8f0" {...common} />
          <Rect x={w / 2 - w * 0.55} y={0} width={w * 0.55} height={t / 3} strokeWidth={1} fill="#e2e8f0" {...common} />
        </>
      ) : kind?.style === 'open' ? (
        <Line points={[-w / 2, 0, w / 2, 0]} dash={[8, 6]} strokeWidth={1} {...common} />
      ) : (
        leaves.map((l, i) => (
          <Group key={i} listening={false}>
            <Line points={l.leaf} strokeWidth={2} {...common} />
            <Line points={l.arc} strokeWidth={1} dash={[5, 4]} {...common} />
          </Group>
        ))
      )}
    </>
  );
}

/** Ký hiệu người nhìn từ trên xuống: vai, đầu và mũi tên hướng nhìn (+y cục bộ). Người ngồi có thêm đùi duỗi ra phía trước. */
function PersonSymbol({ item, module, stroke, selected, valid }: BodyProps) {
  const w = item.width;
  const d = item.depth;
  const color = valid ? (item.color ?? module?.person?.color ?? '#64748b') : '#dc2626';
  const sit = module?.person?.pose === 'sit';
  const torsoR = sit ? Math.min(d / 2, 170) : d / 2;
  const cy = sit ? -d / 2 + torsoR : 0;
  const lw = selected ? 2.5 : 1;

  return (
    <>
      <Rect x={-w / 2} y={-d / 2} width={w} height={d} fill="rgba(0,0,0,0)" />
      {sit && (
        <Rect
          x={-w * 0.3}
          y={cy + torsoR * 0.4}
          width={w * 0.6}
          height={d / 2 - (cy + torsoR * 0.4)}
          fill={color}
          opacity={0.35}
          stroke={stroke}
          strokeWidth={1}
          strokeScaleEnabled={false}
          listening={false}
        />
      )}
      <Ellipse x={0} y={cy} radiusX={w / 2} radiusY={torsoR} fill={color} opacity={0.9} stroke={stroke} strokeWidth={lw} strokeScaleEnabled={false} listening={false} />
      <Circle x={0} y={cy} radius={Math.min(w, torsoR * 2) * 0.32} fill="#f1c27d" stroke={stroke} strokeWidth={1} strokeScaleEnabled={false} listening={false} />
      <Line
        points={[-torsoR * 0.35, cy + torsoR * 0.55, 0, cy + torsoR * 1.05, torsoR * 0.35, cy + torsoR * 0.55]}
        closed
        fill="#ffffff"
        opacity={0.85}
        listening={false}
      />
    </>
  );
}

export function ItemShape({ item, name, module, selected, valid, scale, rotation, onSelect, onDragMove, onDragEnd }: Props) {
interface BodyProps {
  item: Placement;
  module?: CatalogModule;
  stroke: string;
  selected: boolean;
  valid: boolean;
}

/** Ký hiệu cửa đi / cửa sổ: xóa nét tường đoạn cửa, vẽ khung, cánh cửa và cung quét (hoặc kính cửa sổ). */
function OpeningSymbol({ item, module, stroke, selected, valid }: BodyProps) {
  const w = item.width;
  const t = item.depth;
  const kind = module?.opening;
  const lw = selected ? 2.5 : 1.5;
  const common = { stroke, strokeScaleEnabled: false, listening: false } as const;
  const leaves = item.swing ? doorLeaves(w, item.swing, item.hinge ?? 'left') : [];

  return (
    <>
      {/* vùng bấm/kéo, gồm cả vùng cánh cửa quét */}
      <Rect x={-w / 2} y={-t / 2} width={w} height={item.swing ? t / 2 + w : t} fill={!valid ? 'rgba(220,38,38,.12)' : 'rgba(0,0,0,0)'} />
      <Rect x={-w / 2} y={-t / 2} width={w} height={t} fill={!valid ? '#fecaca' : '#ffffff'} listening={false} />
      <Line points={[-w / 2, -t / 2, -w / 2, t / 2]} strokeWidth={lw} {...common} />
      <Line points={[w / 2, -t / 2, w / 2, t / 2]} strokeWidth={lw} {...common} />

      {kind?.type === 'window' ? (
        <>
          <Line points={[-w / 2, -t / 6, w / 2, -t / 6]} strokeWidth={1} {...common} />
          <Line points={[-w / 2, t / 6, w / 2, t / 6]} strokeWidth={1} {...common} />
          {kind.style === 'sliding' && <Line points={[0, -t / 2, 0, t / 2]} strokeWidth={1} {...common} />}
        </>
      ) : kind?.style === 'sliding' ? (
        <>
          <Rect x={-w / 2} y={-t / 3} width={w * 0.55} height={t / 3} strokeWidth={1} fill="#e2e8f0" {...common} />
          <Rect x={w / 2 - w * 0.55} y={0} width={w * 0.55} height={t / 3} strokeWidth={1} fill="#e2e8f0" {...common} />
        </>
      ) : kind?.style === 'open' ? (
        <Line points={[-w / 2, 0, w / 2, 0]} dash={[8, 6]} strokeWidth={1} {...common} />
      ) : (
        leaves.map((l, i) => (
          <Group key={i} listening={false}>
            <Line points={l.leaf} strokeWidth={2} {...common} />
            <Line points={l.arc} strokeWidth={1} dash={[5, 4]} {...common} />
          </Group>
        ))
      )}
    </>
  );
}

/** Ký hiệu người nhìn từ trên xuống: vai, đầu và mũi tên hướng nhìn (+y cục bộ). Người ngồi có thêm đùi duỗi ra phía trước. */
function PersonSymbol({ item, module, stroke, selected, valid }: BodyProps) {
  const w = item.width;
  const d = item.depth;
  const color = valid ? (item.color ?? module?.person?.color ?? '#64748b') : '#dc2626';
  const sit = module?.person?.pose === 'sit';
  const torsoR = sit ? Math.min(d / 2, 170) : d / 2;
  const cy = sit ? -d / 2 + torsoR : 0;
  const lw = selected ? 2.5 : 1;

  return (
    <>
      <Rect x={-w / 2} y={-d / 2} width={w} height={d} fill="rgba(0,0,0,0)" />
      {sit && (
        <Rect
          x={-w * 0.3}
          y={cy + torsoR * 0.4}
          width={w * 0.6}
          height={d / 2 - (cy + torsoR * 0.4)}
          fill={color}
          opacity={0.35}
          stroke={stroke}
          strokeWidth={1}
          strokeScaleEnabled={false}
          listening={false}
        />
      )}
      <Ellipse x={0} y={cy} radiusX={w / 2} radiusY={torsoR} fill={color} opacity={0.9} stroke={stroke} strokeWidth={lw} strokeScaleEnabled={false} listening={false} />
      <Circle x={0} y={cy} radius={Math.min(w, torsoR * 2) * 0.32} fill="#f1c27d" stroke={stroke} strokeWidth={1} strokeScaleEnabled={false} listening={false} />
      <Line
        points={[-torsoR * 0.35, cy + torsoR * 0.55, 0, cy + torsoR * 1.05, torsoR * 0.35, cy + torsoR * 0.55]}
        closed
        fill="#ffffff"
        opacity={0.85}
        listening={false}
      />
    </>
  );
}

export function ItemShape({ item, name, module, selected, valid, scale, rotation, onSelect, onDragMove, onDragEnd }: Props) {
  const { w, d } = footprint({ ...item, rotation });
  const wall = item.elevation > 0;
  const stroke = !valid ? '#dc2626' : selected ? '#0f766e' : '#64748b';
  const custom = item.paint?.body ?? item.color ?? module?.color; // màu riêng > màu mặc định của module > màu theo loại lắp
  const fill = !valid ? '#fecaca' : custom ? tint(custom, 0.55) : wall ? '#e0f2fe' : '#ccfbf1';
  const isFurniture = !item.kind;
  const showLabel = isFurniture && Math.min(w, d) * scale > 40 && Math.max(w, d) * scale > 70;

  const select = (e: { cancelBubble: boolean }) => {
    e.cancelBubble = true; // không cho Stage bắt đầu kéo/bỏ chọn
    onSelect(item.id);
  };

  return (
    <Group
      x={item.x}
      y={item.y}
      draggable
      onMouseDown={select}
      onTouchStart={select}
      onDragMove={(e) => onDragMove(item, e.target)}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        onDragEnd(item, e.target);
      }}
    >
      <Group rotation={rotation}>
        {item.kind === 'opening' ? (
          <OpeningSymbol item={item} module={module} stroke={stroke} selected={selected} valid={valid} />
        ) : item.kind === 'person' ? (
          <PersonSymbol item={item} module={module} stroke={stroke} selected={selected} valid={valid} />
        ) : (
          <>
            <Rect
              x={-item.width / 2}
              y={-item.depth / 2}
              width={item.width}
              height={item.depth}
              fill={fill}
              stroke={stroke}
              strokeWidth={selected ? 2 : 1}
              strokeScaleEnabled={false}
              dash={wall ? [6, 3] : undefined}
            />
            {/* cạnh "mặt trước" của module */}
            <Line
              points={[-item.width / 2, item.depth / 2, item.width / 2, item.depth / 2]}
              stroke={stroke}
              strokeWidth={4}
              strokeScaleEnabled={false}
              listening={false}
            />
          </>
        )}
        {item.kind === 'opening' ? (
          <OpeningSymbol item={item} module={module} stroke={stroke} selected={selected} valid={valid} />
        ) : item.kind === 'person' ? (
          <PersonSymbol item={item} module={module} stroke={stroke} selected={selected} valid={valid} />
        ) : (
          <>
            <Rect
              x={-item.width / 2}
              y={-item.depth / 2}
              width={item.width}
              height={item.depth}
              fill={fill}
              stroke={stroke}
              strokeWidth={selected ? 2 : 1}
              strokeScaleEnabled={false}
              dash={wall ? [6, 3] : undefined}
            />
            {/* cạnh "mặt trước" của module */}
            <Line
              points={[-item.width / 2, item.depth / 2, item.width / 2, item.depth / 2]}
              stroke={stroke}
              strokeWidth={4}
              strokeScaleEnabled={false}
              listening={false}
            />
          </>
        )}
      </Group>
      {showLabel && (
        <Text
          x={-w / 2}
          y={-d / 2}
          width={w}
          height={d}
          align="center"
          verticalAlign="middle"
          text={`${name}\n${item.width} × ${item.depth}`}
          fontSize={11 / scale}
          fill="#0f172a"
          listening={false}
        />
      )}
    </Group>
  );
}
