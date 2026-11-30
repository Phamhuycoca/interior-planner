import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { MM, partitionTransform, polygonSign, wallHoles, wallPieces, wallTransform } from '../scene/to3d';
import type { Placement, Room } from '../scene/types';

export function RoomMesh({ room, items }: { room: Room; items: Placement[] }) {
  const floor = useMemo(() => {
    // shape đặt ở mặt phẳng XY với (x, -y), xoay -90° quanh X => nằm ngang với y2D -> +z
    const shape = new THREE.Shape(room.points.map((p) => new THREE.Vector2(p.x * MM, -p.y * MM)));
    return new THREE.ShapeGeometry(shape);
  }, [room.points]);
  useEffect(() => () => floor.dispose(), [floor]);

  const sign = polygonSign(room.points);

  return (
    <group>
      <mesh geometry={floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <meshStandardMaterial color="#e8dfd2" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>

      {room.points.map((a, i) => {
        const b = room.points[(i + 1) % room.points.length];
        const w = wallTransform(a, b, sign);
        if (w.length === 0) return null;
        const lenMm = w.length / MM;
        const dir = { x: (b.x - a.x) / lenMm, y: (b.y - a.y) / lenMm };
        // mỗi mảnh là một tấm phẳng một mặt hướng vào phòng; chỗ có cửa thì chừa lỗ
        return wallPieces(lenMm, room.height, wallHoles(items, a, b)).map((p, k) => {
          const tc = (p.t0 + p.t1) / 2;
          return (
            <mesh
              key={`${i}-${k}`}
              position={[(a.x + dir.x * tc) * MM, ((p.z0 + p.z1) / 2) * MM, (a.y + dir.y * tc) * MM]}
              rotation={[0, w.rotationY, 0]}
              receiveShadow
            >
              <planeGeometry args={[(p.t1 - p.t0) * MM, (p.z1 - p.z0) * MM]} />
              <meshStandardMaterial color="#f5f5f4" roughness={1} />
            </mesh>
          );
        });
      })}

      {(room.partitions ?? []).map((w) => {
        const t = partitionTransform(w, room.height);
        const lenMm = t.length / MM;
        const dir = { x: (w.b.x - w.a.x) / lenMm, y: (w.b.y - w.a.y) / lenMm };
        const heightMm = w.height ?? room.height;
        return wallPieces(lenMm, heightMm, wallHoles(items, w.a, w.b)).map((p, k) => {
          const tc = (p.t0 + p.t1) / 2;
          return (
            <mesh
              key={`${w.id}-${k}`}
              position={[(w.a.x + dir.x * tc) * MM, ((p.z0 + p.z1) / 2) * MM, (w.a.y + dir.y * tc) * MM]}
              rotation={[0, t.rotationY, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[(p.t1 - p.t0) * MM, (p.z1 - p.z0) * MM, t.thickness]} />
              <meshStandardMaterial color="#e7e5e4" roughness={1} />
            </mesh>
          );
        });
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
