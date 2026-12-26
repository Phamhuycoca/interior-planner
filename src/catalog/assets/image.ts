import { MAX_TEXTURE_CHARS } from '../customModules';

const MAX_SRC_BYTES = 10_000_000;
const MAX_SIDE = 400; // texture xem trước; ảnh gốc không được giữ lại
const QUALITIES = [0.85, 0.7, 0.55, 0.4];

/** Thu nhỏ ảnh về <= 400px, JPEG, đủ nhẹ để lưu trong trình duyệt. Chỉ chạy trên trình duyệt. */
export async function fileToTexture(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Chỉ nhận ảnh PNG, JPG hoặc WebP');
  if (file.size > MAX_SRC_BYTES) throw new Error('Ảnh quá lớn (tối đa 10 MB)');
  const bmp = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không xử lý được ảnh');
    ctx.fillStyle = '#ffffff'; // ảnh PNG trong suốt -> nền trắng
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    for (const q of QUALITIES) {
      const url = canvas.toDataURL('image/jpeg', q);
      if (url.length <= MAX_TEXTURE_CHARS * 0.7) return url;
    }
    throw new Error('Không nén được ảnh xuống đủ nhẹ, hãy dùng ảnh khác');
  } finally {
    bmp.close();
  }
}
