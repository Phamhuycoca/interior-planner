import { Suspense, useEffect, useMemo } from 'react';
import { Edges, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { fitModel } from '../scene/modelFit';
import { itemTransform, MM } from '../scene/to3d';
import type { CatalogModule, Placement } from '../scene/types';
import { ModelBoundary } from './ModelBoundary';
import { OpeningMesh } from './OpeningMesh';
import { PersonMesh } from './PersonMesh';
import { useModelUrl } from './useModelUrl';

interface Props {
  item: Placement;
  color: string;
  texture?: string; // ảnh mặt trước (URL hoặc data URL)
  model?: string; // tham chiếu GLB
  modelRotation?: number;
  tint?: string; // màu riêng người dùng chọn: nhuộm mô hình GLB (khối hộp dùng `color`)
  module?: CatalogModule; // để biết kiểu cửa / tư thế người
  selected: boolean;
  valid: boolean;
  onSelect: (id: string) => void;
}

interface Dims {
  w: number;
  h: number;
  d: number;
}

function FrontPhoto({ url, w, h, z }: { url: string; w: number; h: number; z: number }) {
  const map = useTexture(url);
  return (
    <mesh position={[0, 0, z]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={map} roughness={0.8} />
    </mesh>
  );
}

/** Khối hộp đúng kích thước; mặt trước dán ảnh nếu có. Dùng khi chưa có mô hình hoặc mô hình lỗi. */
function BoxBody({ dims, color, texture, selected, valid }: { dims: Dims } & Pick<Props, 'color' | 'texture' | 'selected' | 'valid'>) {
  const { w, h, d } = dims;
  const frontZ = d / 2 + 0.002;
  return (
    <>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color={valid ? color : '#ef4444'}
          roughness={0.7}
          emissive={selected ? '#0f766e' : '#000000'}
          emissiveIntensity={selected ? 0.3 : 0}
        />
        <Edges color={selected ? '#0f766e' : '#475569'} />
      </mesh>
      {texture ? (
        <Suspense fallback={null}>
          <FrontPhoto url={texture} w={w} h={h} z={frontZ} />
        </Suspense>
      ) : (
        // tấm tối ở mặt trước để nhận ra hướng, khớp cạnh đậm bên 2D
        <mesh position={[0, 0, frontZ]}>
          <planeGeometry args={[w * 0.92, h * 0.92]} />
          <meshBasicMaterial color="#000000" transparent opacity={0.12} />
        </mesh>
      )}
    </>
  );
}

/** Mô hình GLB co giãn cho vừa khít khối Dài × Rộng × Cao, đáy chạm sàn, mặt trước quay về +Z. */
function GlbModel({ url, dims, rotation, tint }: { url: string; dims: Dims; rotation: number; tint?: string }) {
  const gltf = useGLTF(url);
  const { object, owned } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const owned: THREE.Material[] = []; // vật liệu nhân bản riêng cho module này (để nhuộm màu mà không ảnh hưởng module khác)
    const paint = (mat: THREE.Material) => {
      const c = mat.clone() as THREE.MeshStandardMaterial;
      if (c.color) c.color.set(tint as string); // nhân với màu/texture gốc của mô hình
      owned.push(c);
      return c;
    };
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        if (tint) m.material = Array.isArray(m.material) ? m.material.map(paint) : paint(m.material);
      }
    });
    return { object: clone, owned };
  }, [gltf, tint]);
  useEffect(() => () => owned.forEach((m) => m.dispose()), [owned]);
  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(gltf.scene);
    return fitModel(
      { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] },
      dims,
      rotation,
    );
  }, [gltf, dims.w, dims.h, dims.d, rotation]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <group position={fit.position}>
      <group scale={fit.scale}>
        <group rotation={[0, fit.rotationY, 0]}>
          <primitive object={object} />
        </group>
      </group>
    </group>
  );
}

/** Vùng bấm chọn + viền khi chọn / tô đỏ khi sai vị trí (mô hình GLB không có khối hộp để tô). */
function SelectionBox({ dims, selected, valid }: { dims: Dims } & Pick<Props, 'selected' | 'valid'>) {
  const show = selected || !valid;
  return (
    <mesh>
      <boxGeometry args={[dims.w, dims.h, dims.d]} />
      <meshBasicMaterial
        color={valid ? '#0f766e' : '#ef4444'}
        transparent
        opacity={!valid ? 0.28 : selected ? 0.1 : 0}
        depthWrite={false}
      />
      {show && <Edges color={valid ? '#0f766e' : '#ef4444'} />}
    </mesh>
  );
}

export function ItemMesh({ item, color, texture, model, modelRotation = 0, tint, module, selected, valid, onSelect }: Props) {
  const { position, rotationY } = itemTransform(item);
  const dims = { w: item.width * MM, h: item.height * MM, d: item.depth * MM };
  const modelUrl = useModelUrl(model);
  const box = <BoxBody dims={dims} color={color} texture={texture} selected={selected} valid={valid} />;

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item.id);
      }}
    >
      {item.kind === 'opening' && module?.opening ? (
        <>
          <OpeningMesh item={item} type={module.opening.type} style={module.opening.style} color={item.color ?? module.color} />
          <SelectionBox dims={dims} selected={selected} valid={valid} />
        </>
      ) : item.kind === 'person' ? (
        <>
          <PersonMesh item={item} pose={module?.person?.pose ?? 'stand'} color={item.color ?? module?.person?.color ?? '#64748b'} />
          <SelectionBox dims={dims} selected={selected} valid={valid} />
        </>
      ) : modelUrl ? (
        <ModelBoundary key={modelUrl} fallback={box}>
          <Suspense fallback={box}>
            <GlbModel url={modelUrl} dims={dims} rotation={modelRotation} tint={tint} />
            <SelectionBox dims={dims} selected={selected} valid={valid} />
          </Suspense>
        </ModelBoundary>
      ) : (
        box
      )}
    </group>
  );
}
