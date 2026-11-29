import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { MM, partitionTransform, polygonSign, wallTransform } from '../scene/to3d';
import type { Room } from '../scene/types';

export function RoomMesh({ room }: { room: Room }) {
  const floor = useMemo(() => {
    // shape đặt ở mặt phẳng XY với (x, -y), xoay -90° quanh X => nằm ngang với y2D -> +z
    const shape = new THREE.Shape(room.points.map((p) => new THREE.Vector2(p.x * MM, -p.y * MM)));
    return new THREE.ShapeGeometry(shape);
  }, [room.points]);
  useEffect(() => () => floor.dispose(), [floor]);

  const sign = polygonSign(room.points);
  const H = room.height * MM;

  return (
    <group>
      <mesh geometry={floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <meshStandardMaterial color="#e8dfd2" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {room.points.map((a, i) => {
        const b = room.points[(i + 1) % room.points.length];
        const w = wallTransform(a, b, sign);
        if (w.length === 0) return null;
        return (
          <mesh key={i} position={[w.center[0], H / 2, w.center[1]]} rotation={[0, w.rotationY, 0]} receiveShadow>
            <planeGeometry args={[w.length, H]} />
            <meshStandardMaterial color="#f5f5f4" roughness={1} />
          </mesh>
        );
      })}
      {(room.partitions ?? []).map((w) => {
        const t = partitionTransform(w, room.height);
        return (
          <mesh key={w.id} position={t.position} rotation={[0, t.rotationY, 0]} castShadow receiveShadow>
            <boxGeometry args={[t.length, t.height, t.thickness]} />
            <meshStandardMaterial color="#e7e5e4" roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
}
