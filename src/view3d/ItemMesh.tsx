import { Suspense, useEffect, useMemo } from 'react';
import { Suspense, useEffect, useMemo } from 'react';
import { Edges, useGLTF, useTexture } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { fitModel } from '../scene/modelFit';
import { shade } from '../scene/palette';
import { isRegionId } from '../scene/paint';
import { itemTransform, MM } from '../scene/to3d';
import type { CatalogModule, Placement } from '../scene/types';
import { useUi } from '../ui/store';
import { ModelBoundary } from './ModelBoundary';
import { OpeningMesh } from './OpeningMesh';
import { PersonMesh } from './PersonMesh';
import { useModelRegions } from './regions';
import { useModelUrl } from './useModelUrl';

interface Props {
  item: Placement;
  color: string; // màu nền của khối hộp (đã gồm màu riêng > mặc định module > theo nhóm)
  texture?: string; // ảnh mặt trước (URL hoặc data URL)
  model?: string; // tham chiếu GLB
  modelRotation?: number;
  tint?: string; // màu chung người dùng chọn: nhuộm mô hình GLB
  module?: CatalogModule; // để biết kiểu cửa / tư thế người
  selected: boolean;
  valid: boolean;
  /** Bấm vào module; `region` là vùng bị bấm (nếu xác định được) để chế độ Tô màu biết tô chỗ nào. */
  onPick: (id: string, region?: string) => void;
}

interface Dims {
  w: number;
  h: number;
  d: number;
}

/** Vùng của phần bị bấm: lấy từ userData.region của mesh; mesh nhiều vật liệu thì theo chỉ số mặt. */
function regionOf(e: ThreeEvent<MouseEvent>): string | undefined {
  const r = (e.object as THREE.Object3D).userData?.region as unknown;
  if (Array.isArray(r)) return r[e.face?.materialIndex ?? 0] as string | undefined;
  return typeof r === 'string' ? r : undefined;
}

function FrontPhoto({ url, w, h, z }: { url: string; w: number; h: number; z: number }) {
  const map = useTexture(url);
  return (
    <mesh position={[0, 0, z]} userData={{ region: 'front' }}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={map} roughness={0.8} />
    </mesh>
  );
}

/** Một vùng của khối nội thất: mesh có userData.region để bấm vào là biết đang tô vùng nào. */
function Part({ region, size, pos, color, selected }: {
  region: string; size: [number, number, number]; pos: [number, number, number]; color: string; selected: boolean;
}) {
  return (
    <mesh position={pos} castShadow receiveShadow userData={{ region }}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.7} emissive={selected ? '#0f766e' : '#000000'} emissiveIntensity={selected ? 0.25 : 0} />
    </mesh>
  );
}

/**
 * Khối hộp đúng kích thước, chia bốn vùng tô màu được: chân đế, thân, mặt trên, mặt trước (tấm nhô nhẹ).
 * Thân là màu nền: vùng nào chưa tô thì theo màu thân. Dùng khi chưa có mô hình GLB hoặc mô hình lỗi.
 */
function BoxBody({ dims, base, paint, texture, selected, valid }: {
  dims: Dims; base: string; paint?: Record<string, string>; texture?: string; selected: boolean; valid: boolean;
}) {
  const { w, h, d } = dims;
  const baseH = Math.min(0.08, h * 0.12);
  const topH = Math.min(0.03, h * 0.06);
  const bodyH = h - baseH - topH;
  const bodyY = -h / 2 + baseH + bodyH / 2;
  const bodyC = paint?.body ?? base;
  const pick = (region: string, fallback: string) => (valid ? (paint?.[region] ?? fallback) : '#ef4444');

  return (
    <>
      <Part region="base" size={[w, baseH, d]} pos={[0, -h / 2 + baseH / 2, 0]} color={pick('base', bodyC)} selected={selected} />
      <Part region="body" size={[w, bodyH, d]} pos={[0, bodyY, 0]} color={valid ? bodyC : '#ef4444'} selected={selected} />
      <Part region="top" size={[w, topH, d]} pos={[0, h / 2 - topH / 2, 0]} color={pick('top', bodyC)} selected={selected} />
      {texture ? (
        <Suspense fallback={null}>
          <FrontPhoto url={texture} w={w} h={h} z={d / 2 + 0.002} />
        </Suspense>
      ) : (
        // tấm mặt trước nhô 6 mm; mặc định hơi tối hơn thân để nhận ra hướng, khớp cạnh đậm bên 2D
        <Part
          region="front"
          size={[Math.max(0.01, w - 0.04), Math.max(0.01, bodyH - 0.04), 0.012]}
          pos={[0, bodyY, d / 2 + 0.006]}
          color={pick('front', shade(bodyC, 0.07))}
          selected={selected}
        />
      )}
      <mesh raycast={() => null}>
        <boxGeometry args={[w, h, d]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges color={selected ? '#0f766e' : '#475569'} />
      </mesh>
    </>
  );
}

/**
 * Mô hình GLB co giãn cho vừa khít khối Dài × Rộng × Cao, đáy chạm sàn, mặt trước quay về +Z.
 * Mỗi vật liệu của mô hình là một vùng tô màu (theo tên vật liệu); `tint` nhuộm mọi vật liệu chưa tô riêng.
 */
function GlbModel({ url, modelRef, dims, rotation, tint, paint }: {
  url: string; modelRef: string; dims: Dims; rotation: number; tint?: string; paint?: Record<string, string>;
}) {
  const gltf = useGLTF(url);
  const { object, owned, names } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const owned: THREE.Material[] = []; // vật liệu nhân bản riêng cho module này (để tô mà không ảnh hưởng module khác)
    const names: string[] = [];
    const keys = new Map<THREE.Material, string>();
    let unnamed = 0;
    const keyOf = (m: THREE.Material) => {
      let k = keys.get(m);
      if (!k) {
        const n = m.name?.trim();
        k = n && isRegionId(n) ? n : `Vật liệu ${++unnamed}`;
        keys.set(m, k);
        if (!names.includes(k)) names.push(k);
      }
      return k;
    };
    const paintMat = (m: THREE.Material, k: string) => {
      const c = paint?.[k] ?? tint;
      if (!c) return m;
      const cl = m.clone() as THREE.MeshStandardMaterial;
      if (cl.color) cl.color.set(c); // nhân với màu/texture gốc của vật liệu
      owned.push(cl);
      return cl;
    };
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const ks = mats.map(keyOf);
      const painted = mats.map((mat, i) => paintMat(mat, ks[i]));
      m.material = Array.isArray(m.material) ? painted : painted[0];
      m.userData.region = Array.isArray(m.material) ? ks : ks[0];
    });
    return { object: clone, owned, names };
  }, [gltf, tint, paint]);
  useEffect(() => () => owned.forEach((m) => m.dispose()), [owned]);
  useEffect(() => useModelRegions.getState().setRegions(modelRef, names), [modelRef, names]);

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

/** Vùng bấm chọn + viền khi chọn / tô đỏ khi sai vị trí. Ở chế độ Tô màu không chặn tia để bấm trúng đúng phần bên trong. */
function SelectionBox({ dims, selected, valid }: { dims: Dims; selected: boolean; valid: boolean }) {
  const paintMode = useUi((s) => s.paintMode);
  const show = selected || !valid;
  return (
    <mesh raycast={paintMode ? () => null : undefined}>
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

export function ItemMesh({ item, color, texture, model, modelRotation = 0, tint, module, selected, valid, onPick }: Props) {
  const { position, rotationY } = itemTransform(item);
  const dims = { w: item.width * MM, h: item.height * MM, d: item.depth * MM };
  const modelUrl = useModelUrl(model);
  const box = <BoxBody dims={dims} base={color} paint={item.paint} texture={texture} selected={selected} valid={valid} />;

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onPick(item.id, regionOf(e));
      }}
    >
      {item.kind === 'opening' && module?.opening ? (
        <>
          <OpeningMesh item={item} type={module.opening.type} style={module.opening.style} color={item.color ?? module.color} paint={item.paint} />
          <SelectionBox dims={dims} selected={selected} valid={valid} />
        </>
      ) : item.kind === 'person' ? (
        <>
          <PersonMesh item={item} pose={module?.person?.pose ?? 'stand'} color={item.color ?? module?.person?.color ?? '#64748b'} paint={item.paint} />
          <SelectionBox dims={dims} selected={selected} valid={valid} />
        </>
      ) : modelUrl ? (
        <ModelBoundary key={modelUrl} fallback={box}>
          <Suspense fallback={box}>
            <GlbModel url={modelUrl} modelRef={model ?? modelUrl} dims={dims} rotation={modelRotation} tint={tint} paint={item.paint} />
            <SelectionBox dims={dims} selected={selected} valid={valid} />
          </Suspense>
        </ModelBoundary>
      ) : (
        box
      )}
    </group>
  );
}
