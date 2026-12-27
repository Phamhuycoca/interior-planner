import { useEffect } from 'react';
import { redo, removeOutlineVertex, removePartition, removeSelected, rotateSelectedBy, undo } from '../../scene/actions';
import { useScene } from '../../scene/store';
import { saveProjectFile } from '../../project/projectIo';
import { useLayout } from './layoutStore';
import { useUi } from '../../ui/store';
import { WIDE_QUERY } from '../../../../shared/useMedia';

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 's') {
        e.preventDefault(); // Ctrl+S = lưu dự án ra file (không để trình duyệt lưu cả trang)
        saveProjectFile();
      } else if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        redo();
      } else if (!mod && key === 'r') {
        rotateSelectedBy(e.shiftKey ? -90 : 90);
      } else if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        const ui = useUi.getState();
        if (ui.roomEdit && ui.selPartition) removePartition(ui.selPartition);
        else if (ui.roomEdit && ui.selVertex !== null) removeOutlineVertex(ui.selVertex);
        else if (!ui.roomEdit) removeSelected(); // đang sửa phòng thì không xóa nhầm nội thất
      } else if (!mod && (key === '[' || key === ']') && window.matchMedia(WIDE_QUERY).matches) {
        e.preventDefault();
        const layout = useLayout.getState();
        if (key === '[') layout.toggleLeft();
        else layout.toggleRight();
      } else if (key === 'escape') {
        const ui = useUi.getState();
        if (ui.roomEdit && (ui.selVertex !== null || ui.selPartition)) ui.selectVertex(null);
        else if (ui.roomEdit) ui.setRoomEdit(false);
        else useScene.getState().select(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
