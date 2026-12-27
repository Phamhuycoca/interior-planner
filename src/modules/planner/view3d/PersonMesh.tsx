import type { Placement } from '../scene/types';
import { MM } from '../scene/geometry/to3d';

interface Props {
  item: Placement;
  pose: 'stand' | 'sit';
  color: string; // màu áo
  paint?: Record<string, string>; // màu theo vùng: shirt (áo), pants (quần), skin (da)
}

const SKIN = '#f1c27d';
const PANTS = '#334155';

/**
 * Người dựng từ các khối đơn giản, co giãn theo Dài × Rộng × Cao của module (để so tỉ lệ với nội thất).
 * Gốc ở tâm hình hộp bao; mặt trước (hướng nhìn) là +z.
 */
export function PersonMesh({ item, pose, color, paint }: Props) {
  const shirtC = paint?.shirt ?? color;
  const pantsC = paint?.pants ?? PANTS;
  const skinC = paint?.skin ?? SKIN;
  const w = item.width * MM;
  const h = item.height * MM;
  const d = item.depth * MM;
  const base = -h / 2; // sàn

  const box = (key: string, size: [number, number, number], pos: [number, number, number], c: string, region: string) => (
    <mesh key={key} position={pos} castShadow userData={{ region }}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={c} roughness={0.8} />
    </mesh>
  );
  const head = (y: number, z: number, r: number) => (
    <mesh key="head" position={[0, y, z]} scale={[1, 1.12, 1]} castShadow userData={{ region: 'skin' }}>
      <sphereGeometry args={[r, 16, 16]} />
      <meshStandardMaterial color={skinC} roughness={0.7} />
    </mesh>
  );

  if (pose === 'sit') {
    const seat = h * 0.36; // độ cao mặt ngồi
    const torsoH = h * 0.36;
    const zBack = -d / 2 + d * 0.2;
    const headR = h * 0.07;
    return (
      <group>
        {box('torso', [w * 0.8, torsoH, d * 0.26], [0, base + seat + torsoH / 2, zBack], shirtC, 'shirt')}
        {box('armL', [w * 0.12, torsoH * 0.9, d * 0.14], [-w * 0.46, base + seat + torsoH * 0.5, zBack], shirtC, 'shirt')}
        {box('armR', [w * 0.12, torsoH * 0.9, d * 0.14], [w * 0.46, base + seat + torsoH * 0.5, zBack], shirtC, 'shirt')}
        {head(base + seat + torsoH + headR, zBack, headR)}
        {box('thighs', [w * 0.6, h * 0.1, d * 0.55], [0, base + seat - h * 0.05, zBack + d * 0.3], pantsC, 'pants')}
        {box('shinL', [w * 0.22, seat * 0.9, d * 0.12], [-w * 0.17, base + seat * 0.45, d / 2 - d * 0.08], pantsC, 'pants')}
        {box('shinR', [w * 0.22, seat * 0.9, d * 0.12], [w * 0.17, base + seat * 0.45, d / 2 - d * 0.08], pantsC, 'pants')}
      </group>
    );
  }

  const legH = h * 0.48;
  const torsoH = h * 0.34;
  const headR = h * 0.075;
  const torsoY = base + legH + torsoH / 2;
  return (
    <group>
      {box('legL', [w * 0.28, legH, d * 0.5], [-w * 0.17, base + legH / 2, 0], pantsC, 'pants')}
      {box('legR', [w * 0.28, legH, d * 0.5], [w * 0.17, base + legH / 2, 0], pantsC, 'pants')}
      {box('torso', [w * 0.8, torsoH, d * 0.62], [0, torsoY, 0], shirtC, 'shirt')}
      {box('armL', [w * 0.12, torsoH * 0.95, d * 0.3], [-w * 0.46, torsoY - torsoH * 0.03, 0], shirtC, 'shirt')}
      {box('armR', [w * 0.12, torsoH * 0.95, d * 0.3], [w * 0.46, torsoY - torsoH * 0.03, 0], shirtC, 'shirt')}
      {head(base + legH + torsoH + headR, 0, headR)}
    </group>
  );
}
