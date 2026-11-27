import type { TextureCodec } from './optimizeGlb';

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

function canvasToBlob(canvas: AnyCanvas, type: string, quality: number): Promise<Blob | null> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type, quality }).catch(() => null);
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Thu nhỏ về <= maxSize và nén WebP bằng canvas. Chỉ chạy trên trình duyệt. */
export const canvasTextureCodec: TextureCodec = async (bytes, mimeType, maxSize) => {
  const bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: mimeType }), {
    colorSpaceConversion: 'none', // giữ nguyên giá trị điểm ảnh (quan trọng với normal/roughness map)
    premultiplyAlpha: 'none',
  });
  try {
    const scale = Math.min(1, maxSize / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas: AnyCanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0, w, h);

    const webp = await canvasToBlob(canvas, 'image/webp', 0.85);
    if (webp && webp.type === 'image/webp') {
      return { bytes: new Uint8Array(await webp.arrayBuffer()), mimeType: 'image/webp', resized: scale < 1 };
    }
    if (scale < 1) {
      // trình duyệt không nén được WebP: giữ định dạng cũ nhưng vẫn thu nhỏ
      const type = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      const fallback = await canvasToBlob(canvas, type, 0.85);
      if (fallback && fallback.type === type) {
        return { bytes: new Uint8Array(await fallback.arrayBuffer()), mimeType: type, resized: true };
      }
    }
    return null;
  } finally {
    bmp.close();
  }
};
