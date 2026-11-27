export const MAX_GLB_BYTES = 50_000_000; // mức tối đa của file lưu lại (sau khi tối ưu)
export const MAX_GLB_INPUT_BYTES = 150_000_000; // mức tối đa của file tải lên khi bật tự tối ưu

const mb = (bytes: number) => (bytes / 1_000_000).toFixed(1);
export const formatMb = mb;

export const glbTooLargeMessage = (bytes: number, limit = MAX_GLB_BYTES) =>
  `File ${mb(bytes)} MB, vượt mức tối đa ${mb(limit)} MB. Hãy nén bớt (xem gợi ý trong README) rồi tải lại.`;

/** GLB nhị phân: magic "glTF", version 2, và trường length khớp kích thước file (không bị cắt cụt). */
export function isGlbHeader(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 20) return false;
  const v = new DataView(buf);
  return v.getUint32(0, true) === 0x46546c67 && v.getUint32(4, true) === 2 && v.getUint32(8, true) === buf.byteLength;
}
