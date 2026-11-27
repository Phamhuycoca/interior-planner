export const FILE_TOO_LARGE = 'File quá lớn';

export function downloadText(filename: string, text: string, mime = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function readJsonFile(file: File, maxBytes = 5_000_000): Promise<unknown> {
  if (file.size > maxBytes) throw new Error(FILE_TOO_LARGE);
  return JSON.parse(await file.text());
}
