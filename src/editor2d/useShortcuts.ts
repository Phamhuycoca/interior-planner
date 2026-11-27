import { useEffect } from 'react';
import { redo, removeSelected, rotateSelected, undo } from '../scene/actions';
import { useScene } from '../scene/store';
import { useLayout } from '../ui/layoutStore';
import { WIDE_QUERY } from '../ui/useMedia';

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        redo();
      } else if (!mod && key === 'r') {
        rotateSelected();
      } else if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        removeSelected();
      } else if (!mod && (key === '[' || key === ']') && window.matchMedia(WIDE_QUERY).matches) {
        e.preventDefault();
        const layout = useLayout.getState();
        if (key === '[') layout.toggleLeft();
        else layout.toggleRight();
      } else if (key === 'escape') {
        useScene.getState().select(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
