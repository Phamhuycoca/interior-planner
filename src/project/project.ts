import { create } from 'zustand';
import { useCustomModules } from '../catalog/customModuleStore';
import { parseCustomModules, portableModules } from '../catalog/customModules';
import { findModule } from '../catalog/useCatalog';
import { useUi } from '../ui/store';
import { emptyScene, useScene } from '../scene/store';
import type { CatalogModule, Scene } from '../scene/types';
import { parseScene } from '../templates/userTemplates';

export const PROJECT_VERSION = 1;
export const MAX_PROJECT_NAME = 80;

export const cleanProjectName = (s: string) => s.trim().replace(/\s+/g, ' ').slice(0, MAX_PROJECT_NAME);

interface ProjectState {
  name: string;
  setName: (n: string) => void;
}

/** Tên dự án hiện tại (không nằm trong lịch sử hoàn tác). */
export const useProject = create<ProjectState>()((set) => ({
  name: '',
  setName: (n) => set({ name: cleanProjectName(n) }),
}));

/** Tên file an toàn từ tên dự án (bỏ dấu tiếng Việt, ký tự lạ). */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Các module tự tạo mà thiết kế đang dùng (module có sẵn trong ứng dụng thì không cần đi kèm). */
export function usedCustomModules(scene: Scene, all: CatalogModule[]): CatalogModule[] {
  const ids = new Set(scene.items.map((i) => i.moduleId));
  return all.filter((m) => ids.has(m.id));
}

export function serializeProject(name: string, scene: Scene, customModules: CatalogModule[]): string {
  return JSON.stringify(
    {
      app: 'interior-planner',
      kind: 'project',
      version: PROJECT_VERSION,
      name: cleanProjectName(name),
      savedAt: new Date().toISOString(),
      scene: { version: 1, room: scene.room, items: scene.items },
      modules: portableModules(usedCustomModules(scene, customModules)),
    },
    null,
    2,
  );
}

export type ParsedProject =
  | { ok: true; name: string; scene: Scene; modules: CatalogModule[] }
  | { ok: false; error: string };

/** Đọc file dự án. Dữ liệu sai bị bỏ từng phần; chỉ từ chối khi không phải dự án, quá mới, hoặc không đọc được phòng. */
export function parseProject(raw: unknown): ParsedProject {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, error: 'File không phải dự án của ứng dụng' };
  const o = raw as Record<string, unknown>;
  if (o.kind !== 'project') return { ok: false, error: 'File này không phải file dự án (có thể là file mẫu hoặc file module)' };
  if (typeof o.version !== 'number' || !Number.isFinite(o.version)) return { ok: false, error: 'File dự án thiếu số phiên bản' };
  if (o.version > PROJECT_VERSION) return { ok: false, error: 'Dự án được lưu bằng phiên bản mới hơn của ứng dụng' };
  const scene = parseScene(o.scene);
  if (!scene) return { ok: false, error: 'Không đọc được căn phòng trong dự án' };
  return {
    ok: true,
    name: typeof o.name === 'string' ? cleanProjectName(o.name) : '',
    scene,
    modules: parseCustomModules(o.modules),
  };
}

export interface OpenResult {
  items: number;
  importedModules: number; // module tự tạo được thêm vào thư viện
  missingModules: number; // số loại module trong thiết kế mà thư viện không có (hiển thị tạm bằng hình hộp)
}

/** Thay thiết kế hiện tại bằng dự án đã đọc. Lịch sử hoàn tác được xóa (không hoàn tác ngược về dự án trước). */
export function openProject(p: Extract<ParsedProject, { ok: true }>): OpenResult {
  const importedModules = useCustomModules.getState().addMissing(p.modules); // không ghi đè bản của người dùng
  resetScene(p.scene, p.name);
  const missing = new Set(p.scene.items.filter((i) => !findModule(i.moduleId)).map((i) => i.moduleId));
  return { items: p.scene.items.length, importedModules, missingModules: missing.size };
}

export function newProject(): void {
  resetScene(emptyScene(), '');
}

function resetScene(scene: Scene, name: string): void {
  useScene.getState().load(scene);
  useScene.temporal.getState().clear();
  useProject.getState().setName(name);
  const ui = useUi.getState();
  ui.setRoomEdit(false);
  ui.setPaintMode(false);
  ui.requestFit();
}

/** Nội dung và tên file để lưu dự án hiện tại. */
export function exportProject(): { filename: string; text: string } {
  const { name } = useProject.getState();
  const scene = useScene.getState().scene;
  return {
    filename: `${slugify(name) || 'du-an'}.json`,
    text: serializeProject(name, scene, useCustomModules.getState().modules),
  };
}
