import { useEffect, useState } from 'react';
import { Canvas2D } from '../editor2d/Canvas2D';
import { Toolbar } from './layout/Toolbar';
import { useShortcuts } from './layout/useShortcuts';
import { CatalogPanel } from '../panels/catalog/CatalogPanel';
import { PropertiesPanel } from '../panels/properties/PropertiesPanel';
import { ResponsivePanel } from '../../../components/ResponsivePanel';
import { useProject } from '../project/project';
import { ToastBridge } from '../ui/ToastBridge';
import { ViewPanes } from './layout/ViewPanes';
import { useLayout } from './layout/layoutStore';
import { useUi } from '../ui/store';
import { useMedia, WIDE_QUERY } from '../../../shared/useMedia';
import { Canvas3D } from '../view3d/Canvas3D';

export default function App() {
  useShortcuts();
  const mode = useUi((s) => s.viewMode);
  const wide = useMedia(WIDE_QUERY);
  const projectName = useProject((s) => s.name);
  useEffect(() => {
    document.title = projectName ? `${projectName} · Interior Planner` : 'Interior Planner';
  }, [projectName]);
  const { leftVisible, rightVisible, toggleLeft, toggleRight } = useLayout();
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [propsOpen, setPropsOpen] = useState(false);

  const cls = ['app', !wide && 'app-narrow', wide && !leftVisible && 'hide-left', wide && !rightVisible && 'hide-right']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cls}>
      <ResponsivePanel
        wide={wide} placement="left" title="Thư viện module"
        visible={leftVisible} open={catalogOpen} onClose={() => setCatalogOpen(false)}
      >
        <CatalogPanel embedded={!wide} onAdded={() => setCatalogOpen(false)} />
      </ResponsivePanel>
      <main className="main">
        <Toolbar
          wide={wide}
          leftActive={wide && leftVisible}
          rightActive={wide && rightVisible}
          onToggleLeft={wide ? toggleLeft : () => setCatalogOpen(true)}
          onToggleRight={wide ? toggleRight : () => setPropsOpen(true)}
        />
        <ViewPanes mode={mode} render2d={(visible) => <Canvas2D visible={visible} />} render3d={(visible) => <Canvas3D visible={visible} />} />
      </main>
      <ResponsivePanel
        wide={wide} placement="right" title="Thuộc tính"
        visible={rightVisible} open={propsOpen} onClose={() => setPropsOpen(false)}
      >
        <PropertiesPanel embedded={!wide} />
      </ResponsivePanel>
      <ToastBridge />
    </div>
  );
}
