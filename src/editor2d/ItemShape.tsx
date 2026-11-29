import { Group, Line, Rect, Text } from 'react-konva';
import type { Node } from 'konva/lib/Node';
import { footprint } from '../scene/geometry';
import type { Placement } from '../scene/types';

interface Props {
  item: Placement;
  name: string;
  selected: boolean;
  valid: boolean;
  scale: number;
  rotation: number; // góc đang hiển thị (có thể là góc tạm khi kéo/xoay)
  onSelect: (id: string) => void;
  onDragMove: (item: Placement, node: Node) => void;
  onDragEnd: (item: Placement, node: Node) => void;
}

export function ItemShape({ item, name, selected, valid, scale, rotation, onSelect, onDragMove, onDragEnd }: Props) {
  const { w, d } = footprint({ ...item, rotation });
  const wall = item.elevation > 0;
  const stroke = !valid ? '#dc2626' : selected ? '#0f766e' : '#64748b';
  const fill = !valid ? '#fecaca' : wall ? '#e0f2fe' : '#ccfbf1';
  const showLabel = Math.min(w, d) * scale > 40 && Math.max(w, d) * scale > 70;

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
