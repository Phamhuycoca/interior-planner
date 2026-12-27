import type { Placement } from '../scene/types';
import { MM } from '../scene/geometry/to3d';

interface Props {
  item: Placement;
  type: 'door' | 'window';
  style: 'swing' | 'double' | 'sliding' | 'open' | 'fixed';
  color?: string; // màu cánh cửa (cửa đi) hoặc khung (cửa sổ); thiếu = màu mặc định
  paint?: Record<string, string>; // màu theo vùng: leaf (cánh), frame (khung), glass (kính)
}

const FRAME = 0.05; // m
const WOOD = '#b45309';
const FRAME_COLOR = '#e7e5e4';

/**
 * Cửa đi / cửa sổ trong hệ tọa độ cục bộ (gốc ở tâm hình hộp cửa): x dọc tường, y lên trên, z là mặt trước (phía cánh mở).
 * Tường đã được đục lỗ ở RoomMesh, ở đây chỉ dựng khung, cánh/kính và bệ cửa sổ.
 */
export function OpeningMesh({ item, type, style, color, paint }: Props) {
  const w = item.width * MM;
  const h = item.height * MM;
  const t = Math.max(item.depth * MM, 0.12);
  const inner = { w: w - 2 * FRAME, h: h - FRAME };
  const isWindow = type === 'window';
  const leafColor = paint?.leaf ?? color ?? WOOD;
  const frameColor = paint?.frame ?? (isWindow ? (color ?? FRAME_COLOR) : FRAME_COLOR);
  const glassColor = paint?.glass ?? '#93c5fd';
  const handleX = item.hinge === 'right' ? -(w / 2 - 0.12) : w / 2 - 0.12;

  const glass = (key: string, width: number, x: number, z: number) => (
    <mesh key={key} position={[x, 0, z]} userData={{ region: 'glass' }}>
      <boxGeometry args={[width, h - 2 * FRAME, 0.012]} />
      <meshStandardMaterial color={glassColor} transparent opacity={0.35} roughness={0.1} metalness={0.2} depthWrite={false} />
    </mesh>
  );
  const leaf = (key: string, width: number, x: number, z: number, c = leafColor) => (
    <mesh key={key} position={[x, -FRAME / 2, z]} castShadow userData={{ region: 'leaf' }}>
      <boxGeometry args={[width, inner.h, 0.04]} />
      <meshStandardMaterial color={c} roughness={0.7} />
    </mesh>
  );

  return (
    <group>
      {/* khung */}
      <mesh position={[-w / 2 + FRAME / 2, 0, 0]} userData={{ region: 'frame' }}>
        <boxGeometry args={[FRAME, h, t]} />
        <meshStandardMaterial color={frameColor} roughness={0.8} />
      </mesh>
      <mesh position={[w / 2 - FRAME / 2, 0, 0]} userData={{ region: 'frame' }}>
        <boxGeometry args={[FRAME, h, t]} />
        <meshStandardMaterial color={frameColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, h / 2 - FRAME / 2, 0]} userData={{ region: 'frame' }}>
        <boxGeometry args={[w, FRAME, t]} />
        <meshStandardMaterial color={frameColor} roughness={0.8} />
      </mesh>
      {isWindow && (
        <>
          <mesh position={[0, -h / 2 + FRAME / 2, 0]} userData={{ region: 'frame' }}>
            <boxGeometry args={[w, FRAME, t]} />
            <meshStandardMaterial color={frameColor} roughness={0.8} />
          </mesh>
          <mesh position={[0, -h / 2 - 0.015, t / 2 + 0.03]} userData={{ region: 'frame' }}>
            <boxGeometry args={[w + 0.1, 0.03, 0.2]} />
            <meshStandardMaterial color="#d6d3d1" roughness={0.9} />
          </mesh>
        </>
      )}

      {/* cánh / kính */}
      {isWindow ? (
        style === 'sliding' ? (
          <>
            {glass('g1', inner.w / 2 + 0.01, -inner.w / 4, 0.02)}
            {glass('g2', inner.w / 2 + 0.01, inner.w / 4, -0.02)}
          </>
        ) : (
          glass('g', inner.w, 0, 0)
        )
      ) : style === 'swing' ? (
        <>
          {leaf('l', inner.w, 0, 0)}
          <mesh position={[handleX, -FRAME / 2, 0.045]} userData={{ region: 'leaf' }}>
            <sphereGeometry args={[0.025, 12, 12]} />
            <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.3} />
          </mesh>
        </>
      ) : style === 'double' ? (
        <>
          {leaf('l1', inner.w / 2 - 0.004, -inner.w / 4, 0)}
          {leaf('l2', inner.w / 2 - 0.004, inner.w / 4, 0)}
        </>
      ) : style === 'sliding' ? (
        <>
          {leaf('s1', inner.w / 2 + 0.01, -inner.w / 4, 0.03, color ?? '#a8a29e')}
          {leaf('s2', inner.w / 2 + 0.01, inner.w / 4, -0.03, color ?? '#a8a29e')}
        </>
      ) : null}
    </group>
  );
}
