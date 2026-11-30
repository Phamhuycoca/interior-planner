import { Circle, Group, Line } from 'react-konva';
import type { OutlineVertex, Partition, Vec2 } from '../scene/types';

const TEAL = '#0f766e';
const AMBER = '#d97706';
const stop = (e: { cancelBubble: boolean }) => {
  e.cancelBubble = true; // không cho Stage bắt đầu kéo khung nhìn / bỏ chọn
};

interface Props {
  vertices: OutlineVertex[]; // đỉnh gốc (đang kéo thì là bản nháp)
  partitions: Partition[];
  scale: number; // px / mm
  handlePx: number; // bán kính tay nắm trên màn hình
  selVertex: number | null;
  selPartition: string | null;
  onSelectVertex: (i: number) => void;
  onSelectPartition: (id: string) => void;
  onVertexMove: (i: number, pos: Vec2) => Vec2; // trả về vị trí đã hút để tay nắm bám theo
  onVertexCommit: () => boolean;
  onInsert: (edge: number) => void;
  onPartitionMove: (id: string, end: 'a' | 'b', pos: Vec2) => Vec2;
  onPartitionCommit: (id: string, end: 'a' | 'b') => boolean;
}

/** Lớp chỉnh phòng trên 2D: kéo đỉnh, bấm dấu + giữa cạnh để thêm đỉnh, chọn vách và kéo hai đầu vách. */
export function RoomEditLayer(p: Props) {
  const r = p.handlePx / p.scale;
  const n = p.vertices.length;

  return (
    <>
      {p.partitions.map((w) => (
        <Line
          key={`hit-${w.id}`}
          points={[w.a.x, w.a.y, w.b.x, w.b.y]}
          stroke="rgba(0,0,0,0)"
          strokeWidth={Math.max(w.thickness, (p.handlePx * 2) / p.scale)}
          onMouseDown={(e) => {
            stop(e);
            p.onSelectPartition(w.id);
          }}
          onTouchStart={(e) => {
            stop(e);
            p.onSelectPartition(w.id);
          }}
        />
      ))}

      {/* dấu + ở giữa mỗi cạnh: bấm để thêm đỉnh (ẩn khi cạnh quá ngắn trên màn hình) */}
      {p.vertices.map((a, i) => {
        const b = p.vertices[(i + 1) % n];
        if (Math.hypot(b.x - a.x, b.y - a.y) * p.scale < 40) return null;
        return (
          <Group
            key={`mid-${i}`}
            x={(a.x + b.x) / 2}
            y={(a.y + b.y) / 2}
            onMouseDown={stop}
            onTouchStart={stop}
            onClick={() => p.onInsert(i)}
            onTap={() => p.onInsert(i)}
          >
            <Circle radius={r * 0.8} fill="#ffffff" stroke="#94a3b8" strokeWidth={1} strokeScaleEnabled={false} />
            <Line points={[-r * 0.4, 0, r * 0.4, 0]} stroke="#64748b" strokeWidth={1.5} strokeScaleEnabled={false} listening={false} />
            <Line points={[0, -r * 0.4, 0, r * 0.4]} stroke="#64748b" strokeWidth={1.5} strokeScaleEnabled={false} listening={false} />
          </Group>
        );
      })}

      {p.vertices.map((v, i) => (
        <Circle
          key={`v-${i}`}
          x={v.x}
          y={v.y}
          radius={r}
          fill={p.selVertex === i ? TEAL : '#ffffff'}
          stroke={TEAL}
          strokeWidth={2}
          strokeScaleEnabled={false}
          draggable
          onMouseDown={(e) => {
            stop(e);
            p.onSelectVertex(i);
          }}
          onTouchStart={(e) => {
            stop(e);
            p.onSelectVertex(i);
          }}
          onDragMove={(e) => {
            const node = e.target;
            node.position(p.onVertexMove(i, { x: node.x(), y: node.y() }));
          }}
          onDragEnd={(e) => {
            e.cancelBubble = true;
            p.onVertexCommit(); // thất bại thì bản nháp bị xóa và tay nắm tự về vị trí cũ theo props
          }}
        />
      ))}

      {p.partitions.flatMap((w) =>
        (['a', 'b'] as const).map((end) => (
          <Circle
            key={`pe-${w.id}-${end}`}
            x={w[end].x}
            y={w[end].y}
            radius={r}
            fill={p.selPartition === w.id ? AMBER : '#ffffff'}
            stroke={AMBER}
            strokeWidth={2}
            strokeScaleEnabled={false}
            draggable
            onMouseDown={(e) => {
              stop(e);
              p.onSelectPartition(w.id);
            }}
            onTouchStart={(e) => {
              stop(e);
              p.onSelectPartition(w.id);
            }}
            onDragMove={(e) => {
              const node = e.target;
              node.position(p.onPartitionMove(w.id, end, { x: node.x(), y: node.y() }));
            }}
            onDragEnd={(e) => {
              e.cancelBubble = true;
              p.onPartitionCommit(w.id, end);
            }}
          />
        )),
      )}
    </>
  );
}
