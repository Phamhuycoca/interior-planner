import { useUiStyles, useCatalogStyles } from '../../../../styles/antd';
import { useMemo, useState } from 'react';
import { Button, Card, Flex, Popconfirm, Space, Tag, Typography, Upload } from 'antd';
import { DeleteOutlined, DownloadOutlined, EditOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { useCustomModules } from '../../catalog/customModuleStore';
import { modelKey, serializeModules } from '../../catalog/customModules';
import { deleteModel } from '../../catalog/assets/modelDb';
import { useCatalog } from '../../catalog/useCatalog';
import { placeModule } from '../../scene/actions';
import { DND_MIME } from '../../scene/constants';
import { roomBounds } from '../../scene/geometry/geometry';
import { useScene } from '../../scene/store';
import type { CatalogModule } from '../../scene/types';
import { downloadText, FILE_TOO_LARGE, readJsonFile } from '../../../../shared/files';
import { useControlSize } from '../../../../shared/useMedia';
import { useUi } from '../../ui/store';
import { ModuleDialog } from './ModuleDialog';

const { Text, Title } = Typography;
const fmtPrice = (v: number) => v.toLocaleString('vi-VN') + ' ₫';
const toast = (m: string) => useUi.getState().showToast(m);

interface Props {
  embedded?: boolean; // nằm trong ngăn kéo: bỏ viền và tiêu đề (ngăn kéo đã có)
  onAdded?: () => void; // gọi sau khi thêm module bằng cách nhấp (để đóng ngăn kéo)
}

export function CatalogPanel({ embedded = false, onAdded }: Props) {
  const { styles: uiStyles } = useUiStyles();
  const { styles: catalogStyles } = useCatalogStyles();
  const sz = useControlSize();
  const { modules } = useCatalog();
  const customList = useCustomModules((s) => s.modules);
  const remove = useCustomModules((s) => s.remove);
  const importFrom = useCustomModules((s) => s.importFrom);
  const [dialog, setDialog] = useState<{ editing: CatalogModule | null } | null>(null);

  const groups = useMemo(() => {
    const g = new Map<string, CatalogModule[]>();
    for (const m of modules) g.set(m.category, [...(g.get(m.category) ?? []), m]);
    return [...g];
  }, [modules]);

  // Nhấp để thêm (dùng được trên màn hình cảm ứng): đặt gần tâm phòng
  const addAtCenter = (m: CatalogModule) => {
    const b = roomBounds(useScene.getState().scene.room);
    if (placeModule(m, { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }, 0)) onAdded?.();
  };

  const removeModule = (m: CatalogModule) => {
    remove(m.id);
    const key = m.model ? modelKey(m.model) : null;
    if (key) deleteModel(key).catch(() => undefined); // dọn file GLB đã lưu
  };

  const importFile = async (file: File) => {
    try {
      const n = importFrom(await readJsonFile(file, 20_000_000));
      toast(n > 0 ? `Đã nhập ${n} module` : 'Không có module hợp lệ trong file');
    } catch (err) {
      toast(err instanceof Error && err.message === FILE_TOO_LARGE ? FILE_TOO_LARGE : 'File không phải JSON hợp lệ');
    }
  };

  return (
    <aside className={embedded ? 'panel embedded' : 'panel'}>
      {!embedded && <Title level={5} className={uiStyles.flush}>Thư viện module</Title>}
      <Text type="secondary" className={uiStyles.caption}>
        {embedded ? 'Nhấp vào module để thêm vào phòng.' : 'Kéo thả vào mặt bằng, hoặc nhấp để thêm.'}
      </Text>
      <Button type="dashed" block icon={<PlusOutlined />} className={catalogStyles.addButton} onClick={() => setDialog({ editing: null })}>
        Thêm module
      </Button>

      {groups.map(([cat, list]) => (
        <section key={cat}>
          <Text type="secondary" strong className={catalogStyles.groupTitle}>{cat}</Text>
          {list.map((m) => (
            <div
              key={m.id}
              draggable
              className="module-item"
              onDragStart={(e) => {
                e.dataTransfer.setData(DND_MIME, m.id);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => addAtCenter(m)}
            >
              <Card size="small" hoverable classNames={{ root: catalogStyles.card, body: catalogStyles.cardBody }}>
                <Flex gap={8} align="center">
                  {m.texture && <img className="card-thumb" src={m.texture} alt="" draggable={false} />}
                  <div className="card-body">
                    <Space size={4} wrap>
                      <Text strong>{m.name}</Text>
                      {m.custom && <Tag color="cyan" variant="filled" className={uiStyles.flush}>Của tôi</Tag>}
                      {m.model && <Tag color="geekblue" variant="filled" className={uiStyles.flush}>3D</Tag>}
                    </Space>
                    <Text type="secondary" className={uiStyles.caption}>
                      {m.kind === 'opening'
                        ? `Rộng ${m.size.width} × cao ${m.size.height} mm`
                        : `${m.size.width} × ${m.size.depth} × ${m.size.height} mm`}
                    </Text>
                    <Text className={uiStyles.price}>
                      {m.kind === 'person' ? 'Tham chiếu tỉ lệ' : fmtPrice(m.price)}
                    </Text>
                  </div>
                  {m.custom && (
                    <Flex vertical onClick={(e) => e.stopPropagation()}>
                      <Button size={sz} type="text" title="Sửa" icon={<EditOutlined />} onClick={() => setDialog({ editing: m })} />
                      <Popconfirm
                        title={`Xóa module "${m.name}"?`}
                        description="Module đã đặt trong phòng vẫn giữ nguyên."
                        okText="Xóa"
                        cancelText="Hủy"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => removeModule(m)}
                      >
                        <Button size={sz} type="text" danger title="Xóa" icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </Flex>
                  )}
                </Flex>
              </Card>
            </div>
          ))}
        </section>
      ))}

      <Space wrap className={uiStyles.actions}>
        <Button
          size={sz}
          icon={<DownloadOutlined />}
          disabled={customList.length === 0}
          onClick={() => downloadText('module-cua-toi.json', serializeModules(customList))}
        >
          Xuất module của tôi
        </Button>
        <Upload
          accept="application/json,.json"
          showUploadList={false}
          beforeUpload={(file) => {
            void importFile(file);
            return false; // không upload lên server, chỉ đọc file tại chỗ
          }}
        >
          <Button size={sz} icon={<UploadOutlined />}>Nhập JSON</Button>
        </Upload>
      </Space>

      {dialog && <ModuleDialog editing={dialog.editing} onClose={() => setDialog(null)} />}
    </aside>
  );
}
