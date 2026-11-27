import { Canvas2D } from './editor2d/Canvas2D';
import { Toolbar } from './editor2d/Toolbar';
import { useShortcuts } from './editor2d/useShortcuts';
import { CatalogPanel } from './panels/CatalogPanel';
import { PropertiesPanel } from './panels/PropertiesPanel';
import { ToastBridge } from './ui/ToastBridge';
import { useUi } from './ui/store';
import { Canvas3D } from './view3d/Canvas3D';

export default function App() {
  useShortcuts();
  const mode = useUi((s) => s.viewMode);
  return (
    <div className="app">
      <CatalogPanel />
      <main className="main">
        <Toolbar />
        <div className="views">
          {mode !== '3d' && <Canvas2D />}
          {mode !== '2d' && <Canvas3D />}
        </div>
      </main>
      <PropertiesPanel />
      <ToastBridge />
    </div>
  );
}
