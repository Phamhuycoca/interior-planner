import { useStore } from 'zustand';
import { Button, Divider, Segmented, Tooltip } from 'antd';
import { AimOutlined, DeleteOutlined, RedoOutlined, RotateRightOutlined, UndoOutlined } from '@ant-design/icons';
import { redo, removeSelected, rotateSelected, undo } from '../scene/actions';
import { useScene } from '../scene/store';
import { useUi, type ViewMode } from '../ui/store';

export function Toolbar() {
  const hasSelection = useScene((s) => s.selectedId !== null);
  const canUndo = useStore(useScene.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useScene.temporal, (s) => s.futureStates.length > 0);
  const requestFit = useUi((s) => s.requestFit);
  const viewMode = useUi((s) => s.viewMode);
  const setViewMode = useUi((s) => s.setViewMode);

  return (
    <div className="toolbar">
      <Segmented<ViewMode>
        value={viewMode}
        onChange={setViewMode}
        options={[
          { label: '2D', value: '2d' },
          { label: '2D + 3D', value: 'split' },
          { label: '3D', value: '3d' },
        ]}
      />
      <Divider orientation="vertical" />
      <Tooltip title="Hoàn tác (Ctrl+Z)">
        <Button icon={<UndoOutlined />} onClick={undo} disabled={!canUndo}>Hoàn tác</Button>
      </Tooltip>
      <Tooltip title="Làm lại (Ctrl+Shift+Z)">
        <Button icon={<RedoOutlined />} onClick={redo} disabled={!canRedo}>Làm lại</Button>
      </Tooltip>
      <Divider orientation="vertical" />
      <Tooltip title="Xoay 90° (R)">
        <Button icon={<RotateRightOutlined />} onClick={rotateSelected} disabled={!hasSelection}>Xoay</Button>
      </Tooltip>
      <Tooltip title="Xóa (Delete)">
        <Button danger icon={<DeleteOutlined />} onClick={removeSelected} disabled={!hasSelection}>Xóa</Button>
      </Tooltip>
      <Divider orientation="vertical" />
      <Button icon={<AimOutlined />} onClick={requestFit}>Vừa khung</Button>
    </div>
  );
}
