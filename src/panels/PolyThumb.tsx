import type { Vec2 } from '../scene/types';

export function PolyThumb({ points, width = 64, height = 48 }: { points: Vec2[]; width?: number; height?: number }) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const W = Math.max(...xs) - minX || 1;
  const D = Math.max(...ys) - minY || 1;
  return (
    <svg viewBox={`${minX - W * 0.05} ${minY - D * 0.05} ${W * 1.1} ${D * 1.1}`} width={width} height={height} aria-hidden>
      <polygon
        points={points.map((p) => `${p.x},${p.y}`).join(' ')}
        fill="#ccfbf1"
        stroke="#0f766e"
        strokeWidth={Math.max(W, D) * 0.03}
        strokeLinejoin="round"
      />
    </svg>
  );
}
