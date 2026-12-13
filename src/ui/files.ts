export const FILE_TOO_LARGE = 'File quá lớn';

export function downloadText(filename: string, text: string, mime = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Đọc nội dung file dạng chữ. Dùng FileReader để chạy được ở mọi trình duyệt/môi trường (File.text() không phải đâu cũng có). */
export function readFileText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error ?? new Error('Không đọc được file'));
    r.readAsText(file);
  });
}

export async function readJsonFile(file: File, maxBytes = 5_000_000): Promise<unknown> {
  if (file.size > maxBytes) throw new Error(FILE_TOO_LARGE);
  return JSON.parse(await readFileText(file));
}
