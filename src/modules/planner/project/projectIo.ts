import { downloadText, FILE_TOO_LARGE, readJsonFile } from '../../../shared/files';
import { useUi } from '../ui/store';
import { exportProject, parseProject, type OpenResult, type ParsedProject } from './project';
import { emptyScene, useScene } from '../scene/store';

export const MAX_PROJECT_FILE = 20_000_000;

/** Lưu dự án hiện tại ra file .json (tải về). Trả về tên file. */
export function saveProjectFile(): string {
  const { filename, text } = exportProject();
  downloadText(filename, text);
  useUi.getState().showToast(`Đã lưu dự án vào file ${filename}`);
  return filename;
}

/** Đọc và kiểm tra một file dự án; lỗi nào cũng trả về thông báo tiếng Việt, không ném lỗi. */
export async function readProjectFile(file: File): Promise<ParsedProject> {
  try {
    return parseProject(await readJsonFile(file, MAX_PROJECT_FILE));
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error && err.message === FILE_TOO_LARGE ? 'File quá lớn (tối đa 20 MB)' : 'File không phải JSON hợp lệ',
    };
  }
}

/** Thiết kế hiện tại còn trống (chưa khác phòng mặc định) thì mở/tạo mới không cần hỏi xác nhận. */
export function isDesignEmpty(): boolean {
  return JSON.stringify(useScene.getState().scene) === JSON.stringify(emptyScene());
}

export function describeOpen(label: string, r: OpenResult): string {
  const parts = [`Đã mở "${label}": ${r.items} module`];
  if (r.importedModules > 0) parts.push(`thêm ${r.importedModules} module tự tạo vào thư viện`);
  if (r.missingModules > 0) parts.push(`${r.missingModules} loại module không còn trong thư viện (hiển thị tạm bằng hình hộp)`);
  return parts.join(', ');
}
