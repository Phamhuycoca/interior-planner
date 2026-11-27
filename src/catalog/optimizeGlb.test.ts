import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { isGlbHeader } from './glbHeader';
import { countTriangles, optimizeDocument, type TextureCodec } from './optimizeGlb';

const io = () =>
  new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** Lưới N×N (2·N² tam giác) lượn sóng, có texture "ảnh" giả. */
function gridDoc(n: number, withTexture = false): Document {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const pos = new Float32Array((n + 1) * (n + 1) * 3);
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const k = (j * (n + 1) + i) * 3;
      pos.set([i / n, Math.sin(i / 7) * Math.cos(j / 9) * 0.1, j / n], k);
    }
  const idx = new Uint32Array(n * n * 6);
  let t = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      idx.set([a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2], t);
      t += 6;
    }
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(idx).setBuffer(buffer));
  if (withTexture) {
    const tex = doc.createTexture('t').setImage(new Uint8Array(5000)).setMimeType('image/png');
    prim.setMaterial(doc.createMaterial().setBaseColorTexture(tex));
  }
  const mesh = doc.createMesh('m').addPrimitive(prim);
  doc.createScene().addChild(doc.createNode('n').setMesh(mesh));
  return doc;
}

beforeAll(async () => {
  await MeshoptDecoder.ready;
});

describe('optimizeDocument', () => {
  it('nén Meshopt: file nhỏ hơn, ghi/đọc lại được, số đa giác giữ nguyên khi mô hình nhẹ', async () => {
    const baseline = (await io().writeBinary(gridDoc(100))).byteLength;
    const doc = gridDoc(100);
    const report = await optimizeDocument(doc, { maxTriangles: 1_000_000 });
    expect(report.trianglesBefore).toBe(20000);
    expect(report.trianglesAfter).toBe(20000);

    const bytes = await io().writeBinary(doc);
    expect(bytes.byteLength).toBeLessThan(baseline * 0.7);
    expect(isGlbHeader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)).toBe(true);

    const back = await io().readBinary(bytes);
    expect(countTriangles(back)).toBe(20000);
    expect(back.getRoot().listExtensionsUsed().map((e) => e.extensionName)).toContain('EXT_meshopt_compression');
  });

  it('mô hình quá nặng thì giảm đa giác, bản đọc lại khớp báo cáo', async () => {
    const doc = gridDoc(120); // 28.800 tam giác
    const report = await optimizeDocument(doc, { maxTriangles: 6000 });
    expect(report.trianglesBefore).toBe(28800);
    expect(report.trianglesAfter).toBeLessThan(28800);
    expect(report.trianglesAfter).toBeGreaterThan(0);

    const back = await io().readBinary(await io().writeBinary(doc));
    expect(countTriangles(back)).toBe(report.trianglesAfter);
  });

  it('thu nhỏ texture qua codec, bật EXT_texture_webp', async () => {
    const codec: TextureCodec = async () => ({ bytes: new Uint8Array(40), mimeType: 'image/webp', resized: true });
    const doc = gridDoc(20, true);
    const report = await optimizeDocument(doc, { textureCodec: codec });
    expect(report.texturesChanged).toBe(1);
    const back = await io().readBinary(await io().writeBinary(doc));
    expect(back.getRoot().listExtensionsUsed().map((e) => e.extensionName)).toContain('EXT_texture_webp');
    expect(back.getRoot().listTextures()[0].getMimeType()).toBe('image/webp');
  });

  it('codec lỗi hoặc không giảm được thì giữ ảnh gốc, pipeline vẫn chạy tiếp', async () => {
    const failing: TextureCodec = async () => { throw new Error('boom'); };
    const doc = gridDoc(20, true);
    const report = await optimizeDocument(doc, { textureCodec: failing });
    expect(report.texturesChanged).toBe(0);
    expect(doc.getRoot().listTextures()[0].getMimeType()).toBe('image/png');

    const bigger: TextureCodec = async () => ({ bytes: new Uint8Array(9999), mimeType: 'image/webp', resized: false });
    const doc2 = gridDoc(20, true);
    expect((await optimizeDocument(doc2, { textureCodec: bigger })).texturesChanged).toBe(0);
  });
});
