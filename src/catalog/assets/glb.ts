import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Vec3 } from '../../scene/geometry/modelFit';
import { glbTooLargeMessage, isGlbHeader, MAX_GLB_BYTES } from './glbHeader';

/** Kiểm tra file GLB và trả về kích thước gốc (đơn vị của mô hình). Chỉ chạy trên trình duyệt. */
export async function inspectGlb(file: Blob): Promise<Vec3> {
  if (file.size > MAX_GLB_BYTES) throw new Error(glbTooLargeMessage(file.size));
  const buf = await file.arrayBuffer();
  if (!isGlbHeader(buf)) throw new Error('Không phải file .glb hợp lệ (chỉ nhận GLB một file)');

  const draco = new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.5/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  try {
    const gltf = await loader.parseAsync(buf, '');
    const box = new THREE.Box3().setFromObject(gltf.scene);
    if (box.isEmpty()) throw new Error('empty');
    const size = box.getSize(new THREE.Vector3());
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    return [size.x, size.y, size.z];
  } catch {
    throw new Error('Không đọc được mô hình (file hỏng hoặc dùng tính năng chưa hỗ trợ)');
  } finally {
    draco.dispose();
  }
}
