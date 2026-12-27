import { useUiStyles } from '../../../../styles/antd';
import { useStore } from 'zustand';
import { Badge, Button, Divider, Segmented, Tooltip } from 'antd';
import {
  AimOutlined, AppstoreOutlined, BgColorsOutlined, BorderOuterOutlined, DeleteOutlined, EditOutlined, RedoOutlined, RotateRightOutlined, SettingOutlined, UndoOutlined,
} from '@ant-design/icons';
import { redo, removeSelected, rotateSelected, undo } from '../../scene/actions';
import { useScene } from '../../scene/store';
import { ProjectMenu } from '../../project/ProjectMenu';
import { useUi, type ViewMode } from '../../ui/store';

interface Props {
  wide: boolean;
  leftActive: boolean; // thư viện đang hiện (chỉ có nghĩa khi wide)
  rightActive: boolean; // thuộc tính đang hiện (chỉ có nghĩa khi wide)
  onToggleLeft: () => void; // wide: ẩn/hiện cột; hẹp: mở ngăn kéo
  onToggleRight: () => void;
}

// Chữ trên nút (.btn-label) tự ẩn khi khung giữa hẹp (container query trong _layout.scss), chỉ còn biểu tượng.
export function Toolbar({ wide, leftActive, rightActive, onToggleLeft, onToggleRight }: Props) {
  const { styles: uiStyles } = useUiStyles();
  const hasSelection = useScene((s) => s.selectedId !== null);
  const canUndo = useStore(useScene.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useScene.temporal, (s) => s.futureStates.length > 0);
  const requestFit = useUi((s) => s.requestFit);
  const alignWalls = useUi((s) => s.alignWalls);
  const setAlignWalls = useUi((s) => s.setAlignWalls);
  const paintMode = useUi((s) => s.paintMode);
  const setPaintMode = useUi((s) => s.setPaintMode);
  const roomEdit = useUi((s) => s.roomEdit);
  const setRoomEdit = useUi((s) => s.setRoomEdit);
  const viewMode = useUi((s) => s.viewMode);
  const setViewMode = useUi((s) => s.setViewMode);

  return (
    <div className="toolbar">
      <ProjectMenu />
      <Tooltip title={wide ? (leftActive ? 'Ẩn thư viện ( [ )' : 'Hiện thư viện ( [ )') : 'Mở thư viện'}>
        <Button
          type={leftActive ? 'primary' : 'default'}
          ghost={leftActive}
          icon={<AppstoreOutlined />}
          onClick={onToggleLeft}
          aria-label={wide ? 'Ẩn hoặc hiện thư viện module' : 'Mở thư viện module'}
          aria-pressed={wide ? leftActive : undefined}
        >
          <span className="btn-label">Thư viện</span>
        </Button>
      </Tooltip>
      <Segmented<ViewMode>
        value={viewMode}
        onChange={setViewMode}
        options={[
          { label: '2D', value: '2d' },
          { label: '2D + 3D', value: 'split' },
          { label: '3D', value: '3d' },
        ]}
      />
      <Divider orientation="vertical" className={uiStyles.divider} />
      <Tooltip title="Hoàn tác (Ctrl+Z)">
        <Button icon={<UndoOutlined />} onClick={undo} disabled={!canUndo} aria-label="Hoàn tác">
          <span className="btn-label">Hoàn tác</span>
        </Button>
      </Tooltip>
      <Tooltip title="Làm lại (Ctrl+Shift+Z)">
        <Button icon={<RedoOutlined />} onClick={redo} disabled={!canRedo} aria-label="Làm lại">
          <span className="btn-label">Làm lại</span>
        </Button>
      </Tooltip>
      <Divider orientation="vertical" className={uiStyles.divider} />
      <Tooltip title="Xoay 90° (R)">
        <Button icon={<RotateRightOutlined />} onClick={rotateSelected} disabled={!hasSelection} aria-label="Xoay 90 độ">
          <span className="btn-label">Xoay</span>
        </Button>
      </Tooltip>
      <Tooltip title="Xóa (Delete)">
        <Button danger icon={<DeleteOutlined />} onClick={removeSelected} disabled={!hasSelection} aria-label="Xóa module">
          <span className="btn-label">Xóa</span>
        </Button>
      </Tooltip>
      <Tooltip title="Căn tường: khi kéo, module tự xoay song song và sát tường (kể cả tường xiên)">
        <Button
          type={alignWalls ? 'primary' : 'default'}
          ghost={alignWalls}
          icon={<BorderOuterOutlined />}
          onClick={() => setAlignWalls(!alignWalls)}
          aria-label="Tự căn theo tường"
          aria-pressed={alignWalls}
        >
          <span className="btn-label">Căn tường</span>
        </Button>
      </Tooltip>
      <Divider orientation="vertical" className={uiStyles.divider} />
      <Tooltip title="Vừa khung">
        <Button icon={<AimOutlined />} onClick={requestFit} aria-label="Vừa khung">
          <span className="btn-label">Vừa khung</span>
        </Button>
      </Tooltip>
      <Tooltip title="Tô màu: chọn màu rồi bấm vào từng phần trong 3D (nội thất, sàn, tường, vách)">
        <Button
          type={paintMode ? 'primary' : 'default'}
          ghost={paintMode}
          icon={<BgColorsOutlined />}
          onClick={() => setPaintMode(!paintMode)}
          aria-label="Tô màu"
          aria-pressed={paintMode}
        >
          <span className="btn-label">Tô màu</span>
        </Button>
      </Tooltip>
      <Tooltip title="Sửa hình phòng và vách ngăn: kéo đỉnh, bấm dấu + giữa cạnh để thêm đỉnh">
        <Button
          type={roomEdit ? 'primary' : 'default'}
          ghost={roomEdit}
          icon={<EditOutlined />}
          onClick={() => setRoomEdit(!roomEdit)}
          aria-label="Sửa hình phòng"
          aria-pressed={roomEdit}
        >
          <span className="btn-label">Sửa phòng</span>
        </Button>
      </Tooltip>
      <span className="toolbar-right">
        <Tooltip title={wide ? (rightActive ? 'Ẩn thuộc tính ( ] )' : 'Hiện thuộc tính ( ] )') : 'Mở thuộc tính'}>
          <Badge dot={hasSelection && !rightActive} offset={[-4, 4]}>
            <Button
              type={rightActive ? 'primary' : 'default'}
              ghost={rightActive}
              icon={<SettingOutlined />}
              onClick={onToggleRight}
              aria-label={wide ? 'Ẩn hoặc hiện thuộc tính' : 'Mở thuộc tính'}
              aria-pressed={wide ? rightActive : undefined}
            >
              <span className="btn-label">Thuộc tính</span>
            </Button>
          </Badge>
        </Tooltip>
      </span>
    </div>
  );
}
