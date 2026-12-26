import { findModule } from '../../catalog/useCatalog';
import { useUi } from '../../ui/store';
import { paintItemRegion } from '../actions';
import { useScene } from '../store';

/**
 * Người dùng bấm vào một phần của module trong 3D.
 * Luôn chọn module đó; nếu đang ở chế độ Tô màu thì tô (hoặc tẩy) đúng vùng vừa bấm bằng cọ đang chọn.
 * `region` là vùng đọc được từ phần bị bấm; không đọc được (bấm trúng khối bao) thì nội thất dạng hộp mặc định tô "thân".
 * Trả về true nếu đã ghi một thay đổi màu.
 */
export function pickAndPaint(id: string, region?: string): boolean {
  useScene.getState().select(id);
  const ui = useUi.getState();
  if (!ui.paintMode) return false;
  const it = useScene.getState().scene.items.find((i) => i.id === id);
  if (!it) return false;
  const mod = findModule(it.moduleId);
  const target = region ?? (!it.kind && !mod?.model ? 'body' : undefined);
  if (!target) return false;
  ui.setPaintRegion(target);
  return paintItemRegion(id, target, ui.paintTool === 'eraser' ? undefined : ui.paintColor);
}
