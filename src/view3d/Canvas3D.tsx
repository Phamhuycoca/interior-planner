import { useEffect, useMemo, useRef, type ElementRef, type RefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useCatalog } from '../catalog/useCatalog';
import { pickAndPaint } from '../scene/paint/paintPick';
import { isPlacementValid, roomBounds } from '../scene/geometry/geometry';
import { useScene } from '../scene/store';
import { MM } from '../scene/geometry/to3d';
import type { Room } from '../scene/types';
import { useUi } from '../ui/store';
import { colorFor } from './colors';
import { ItemMesh } from './ItemMesh';
import { paneClass } from '../app/layout/ViewPanes';
import { PaintPalette } from './PaintPalette';
import { RoomMesh } from './RoomMesh';

type Controls = ElementRef<typeof OrbitControls>;

function Lights({ room }: { room: Room }) {
  const b = roomBounds(room);
  const cx = ((b.minX + b.maxX) / 2) * MM;
  const cz = ((b.minY + b.maxY) / 2) * MM;
  const span = Math.max(b.maxX - b.minX, b.maxY - b.minY) * MM;
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(cx, 0, cz);
  return (
    <>
      <hemisphereLight args={['#ffffff', '#b8b0a4', 0.7]} />
      <primitive object={target} />
      <directionalLight
        castShadow
        target={target}
        position={[cx + span * 0.8, span * 1.6, cz + span * 0.5]}
        intensity={1.1}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-near={0.5}
        shadow-camera-far={span * 5}
        shadow-bias={-0.0005}
      />
    </>
  );
}

/** Đặt camera nhìn vào giữa phòng khi mở, khi đổi kích thước phòng, hoặc bấm "Vừa khung". */
function CameraRig({ controls }: { controls: RefObject<Controls> }) {
  const room = useScene((s) => s.scene.room);
  const fitNonce = useUi((s) => s.fitNonce);
  const { camera, invalidate } = useThree();
  const b = roomBounds(room);
  const key = `${b.maxX - b.minX}x${b.maxY - b.minY}x${room.height}`;

  useEffect(() => {
    const cx = ((b.minX + b.maxX) / 2) * MM;
    const cz = ((b.minY + b.maxY) / 2) * MM;
    const span = Math.max(b.maxX - b.minX, b.maxY - b.minY) * MM;
    camera.position.set(cx + span * 0.7, span * 0.95, cz + span * 1.15);
    controls.current?.target.set(cx, (room.height * MM) * 0.3, cz);
    controls.current?.update();
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fitNonce]);

  return null;
}

/** Khung 3D vừa hiện lại sau khi ẩn: vẽ ngay một khung hình để cập nhật những thay đổi xảy ra lúc ẩn. */
function WakeOnShow({ visible }: { visible: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (visible) invalidate();
  }, [visible, invalidate]);
  return null;
}

export function Canvas3D({ visible = true }: { visible?: boolean } = {}) {
  const room = useScene((s) => s.scene.room);
  const items = useScene((s) => s.scene.items);
  const selectedId = useScene((s) => s.selectedId);
  const select = useScene((s) => s.select);
  const paintMode = useUi((s) => s.paintMode);

  /** Bấm vào module: chọn nó; đang ở chế độ Tô màu thì tô luôn vùng vừa bấm (xem pickAndPaint). */
  const handlePick = (id: string, region?: string) => void pickAndPaint(id, region);
  const { byId } = useCatalog();
  const controls = useRef<Controls>(null);

  const validity = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const it of items) m.set(it.id, isPlacementValid(it, room, items));
    return m;
  }, [items, room]);

  return (
    <div className={paneClass(visible, paintMode && 'painting')} aria-hidden={!visible}>
      <Canvas
        shadows
        frameloop={visible ? 'demand' : 'never'} // vẽ khi scene/camera đổi; khung đang ẩn thì dừng hẳn để khỏi tốn máy
        resize={{ scroll: false, debounce: { scroll: 0, resize: 100 } }} // gom lần đổi kích thước: lúc khung trượt không vẽ lại từng khung hình
        dpr={[1, 2]}
        camera={{ fov: 45, near: 0.1, far: 200, position: [6, 6, 8] }}
        onPointerMissed={() => select(null)}
      >
        <color attach="background" args={['#eef2f7']} />
        <Lights room={room} />
        <RoomMesh room={room} items={items} />
        {items.map((it) => (
          <ItemMesh
            key={it.id}
            item={it}
            color={it.color ?? byId.get(it.moduleId)?.color ?? colorFor(byId.get(it.moduleId)?.category)}
            tint={it.color}
            texture={byId.get(it.moduleId)?.texture}
            module={byId.get(it.moduleId)}
            model={byId.get(it.moduleId)?.model}
            modelRotation={byId.get(it.moduleId)?.modelRotation}
            selected={it.id === selectedId}
            valid={validity.get(it.id) ?? true}
            onPick={handlePick}
          />
        ))}
        <OrbitControls
          ref={controls}
          makeDefault
          maxPolarAngle={Math.PI / 2 - 0.02}
          minDistance={1}
          maxDistance={60}
        />
        <CameraRig controls={controls} />
        <WakeOnShow visible={visible} />
      </Canvas>
      {paintMode && <PaintPalette />}
    </div>
  );
}
