import { Document, WebIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { canvasTextureCodec } from './textureCodec';

/** Giải mã/nén ảnh. Trình duyệt dùng canvas; test dùng bản giả. Trả null = giữ nguyên ảnh gốc. */
export type TextureCodec = (
  bytes: Uint8Array,
  mimeType: string,
  maxSize: number,
) => Promise<{ bytes: Uint8Array; mimeType: string; resized: boolean } | null>;

export interface OptimizeOptions {
  textureCodec?: TextureCodec;
  maxTextureSize?: number; // px, cạnh dài nhất
  maxTriangles?: number; // vượt mức này thì giảm bớt đa giác
  onStage?: (stage: string) => void;
}

export interface OptimizeReport {
  trianglesBefore: number;
  trianglesAfter: number;
  texturesChanged: number;
}

const TEXTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function countTriangles(doc: Document): number {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue; // chỉ đếm TRIANGLES
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      n += (idx ? idx.getCount() : (pos?.getCount() ?? 0)) / 3;
    }
  }
  return Math.floor(n);
}

async function recompressTextures(doc: Document, codec: TextureCodec, maxSize: number): Promise<number> {
  let changed = 0;
  let usedWebp = false;
  for (const tex of doc.getRoot().listTextures()) {
    const img = tex.getImage();
    const mime = tex.getMimeType();
    if (!img || !TEXTURE_TYPES.includes(mime)) continue; // KTX2/Basis... để nguyên
    const out = await codec(img, mime, maxSize).catch(() => null);
    if (!out) continue;
    if (!out.resized && out.bytes.byteLength >= img.byteLength * 0.9) continue; // không đáng đổi
    tex.setImage(out.bytes).setMimeType(out.mimeType);
    if (out.mimeType === 'image/webp') usedWebp = true;
    changed++;
  }
  if (usedWebp && !doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_texture_webp')) {
    doc.createExtension(EXTTextureWebP).setRequired(true);
  }
  return changed;
}

/**
 * Tối ưu một Document glTF: dọn dữ liệu thừa, giảm đa giác nếu quá nặng, thu nhỏ texture,
 * nén hình học bằng Meshopt. Không đổi hình dáng nhìn thấy được ở mức bình thường.
 */
export async function optimizeDocument(doc: Document, opts: OptimizeOptions = {}): Promise<OptimizeReport> {
  const { textureCodec, maxTextureSize = 1024, maxTriangles = 150_000, onStage } = opts;
  const trianglesBefore = countTriangles(doc);

  onStage?.('Dọn dữ liệu thừa…');
  await doc.transform(dedup(), prune(), weld());

  let trianglesAfter = countTriangles(doc);
  if (trianglesAfter > maxTriangles) {
    onStage?.('Giảm số đa giác…');
    await MeshoptSimplifier.ready;
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: maxTriangles / trianglesAfter, error: 0.01 }));
    trianglesAfter = countTriangles(doc);
  }

  let texturesChanged = 0;
  if (textureCodec) {
    onStage?.('Thu nhỏ texture…');
    texturesChanged = await recompressTextures(doc, textureCodec, maxTextureSize);
  }

  onStage?.('Nén hình học…');
  await MeshoptEncoder.ready;
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));

  return { trianglesBefore, trianglesAfter, texturesChanged };
}

/** Đọc GLB -> tối ưu -> ghi lại GLB. Chạy hoàn toàn trên trình duyệt. */
export async function optimizeGlbBlob(
  file: Blob,
  onStage?: (stage: string) => void,
): Promise<{ blob: Blob; report: OptimizeReport }> {
  const io = new WebIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  await MeshoptDecoder.ready;
  const doc = await io.readBinary(new Uint8Array(await file.arrayBuffer()));
  const report = await optimizeDocument(doc, { textureCodec: canvasTextureCodec, onStage });
  const bytes = await io.writeBinary(doc);
  return { blob: new Blob([bytes as BlobPart], { type: 'model/gltf-binary' }), report };
}
