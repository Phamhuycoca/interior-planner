import { Circle, Line, Text } from 'react-konva';
import { snapAngle } from '../scene/geometry/geometry';
import type { Placement } from '../scene/types';

interface Props {
  item: Placement;
  rotation: number; // góc đang hiển thị
  scale: number; // px / mm
  handlePx: number;
  wallBases: number[]; // góc gốc của các tường quanh module (để hút song song tường)
  onPreview: (rotation: number) => void;
  onCommit: () => void;
}

const stop = (e: { cancelBubble: boolean }) => {
  e.cancelBubble = true;
};

/**
 * Tay nắm xoay nằm phía sau module (phía đối diện mặt trước). Kéo quanh tâm module để xoay tự do;
 * tự hút vào bội của 15° và góc song song với các bức tường gần đó.
 */
export function RotateHandle({ item, rotation, scale, handlePx, wallBases, onPreview, onCommit }: Props) {
  const r = handlePx / scale;
  const dist = item.depth / 2 + 36 / scale;
  const th = (rotation * Math.PI) / 180;
  const at = (len: number) => ({ x: item.x + len * Math.sin(th), y: item.y - len * Math.cos(th) });
  const handle = at(dist);
  const stem = at(item.depth / 2);

  return (
    <>
      <Line points={[stem.x, stem.y, handle.x, handle.y]} stroke="#0f766e" strokeWidth={1.5} dash={[4, 3]} strokeScaleEnabled={false} listening={false} />
      <Circle
        x={handle.x}
        y={handle.y}
        radius={r}
        fill="#ffffff"
        stroke="#0f766e"
        strokeWidth={2}
        strokeScaleEnabled={false}
        draggable
        onMouseDown={stop}
        onTouchStart={stop}
        onDragMove={(e) => {
          const node = e.target;
          const raw = (Math.atan2(node.x() - item.x, -(node.y() - item.y)) * 180) / Math.PI;
          const snapped = snapAngle(raw, wallBases);
          onPreview(snapped);
          const t = (snapped * Math.PI) / 180;
          node.position({ x: item.x + dist * Math.sin(t), y: item.y - dist * Math.cos(t) });
        }}
        onDragEnd={(e) => {
          e.cancelBubble = true;
          onCommit();
        }}
      />
      <Text
        x={handle.x + r * 1.4}
        y={handle.y - 6 / scale}
        text={`${rotation.toFixed(1)}°`}
        fontSize={12 / scale}
        fill="#0f766e"
        listening={false}
      />
    </>
  );
}
