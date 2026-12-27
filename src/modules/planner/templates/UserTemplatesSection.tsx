import { useUiStyles, useTemplateStyles } from '../../../styles/antd';
import { useState } from 'react';
import { Button, Card, Checkbox, Flex, Input, Popconfirm, Space, Typography, Upload } from 'antd';
import { CloseOutlined, DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { applyUserTemplate } from '../scene/actions';
import { roomBounds } from '../scene/geometry/geometry';
import { useScene } from '../scene/store';
import { useTemplates } from './templateStore';
import { cleanName, makeTemplate, MAX_NAME, MAX_TEMPLATES, serializeTemplates } from './userTemplates';
import { downloadText, FILE_TOO_LARGE, readJsonFile } from '../../../shared/files';
import { useUi } from '../ui/store';
import { useControlSize } from '../../../shared/useMedia';
import { PolyThumb } from './PolyThumb';

const { Text, Title } = Typography;
const toast = (m: string) => useUi.getState().showToast(m);

export function UserTemplatesSection() {
  const { styles: uiStyles } = useUiStyles();
  const { styles: templateStyles } = useTemplateStyles();
  const sz = useControlSize();
  const templates = useTemplates((s) => s.templates);
  const add = useTemplates((s) => s.add);
  const remove = useTemplates((s) => s.remove);
  const importFrom = useTemplates((s) => s.importFrom);
  const itemCount = useScene((s) => s.scene.items.length);

  const [name, setName] = useState('');
  const [withItems, setWithItems] = useState(true);

  const save = () => {
    const n = cleanName(name);
    if (!n) return toast('Nhập tên cho mẫu');
    const ok = add(makeTemplate(n, useScene.getState().scene, withItems && itemCount > 0));
    if (!ok) return toast(`Tối đa ${MAX_TEMPLATES} mẫu, hãy xóa bớt mẫu cũ`);
    setName('');
    toast(`Đã lưu mẫu "${n}"`);
  };

  const importFile = async (file: File) => {
    try {
      const n = importFrom(await readJsonFile(file));
      toast(n > 0 ? `Đã nhập ${n} mẫu` : 'Không có mẫu hợp lệ trong file');
    } catch (err) {
      toast(err instanceof Error && err.message === FILE_TOO_LARGE ? FILE_TOO_LARGE : 'File không phải JSON hợp lệ');
    }
  };

  return (
    <section>
      <Title level={5} className={uiStyles.subsectionTitle}>Mẫu của tôi</Title>
      <Space.Compact block>
        <Input
          value={name}
          maxLength={MAX_NAME}
          placeholder="Tên mẫu, ví dụ: Căn hộ 2PN"
          onChange={(e) => setName(e.target.value)}
          onPressEnter={save}
        />
        <Button type="primary" onClick={save}>Lưu</Button>
      </Space.Compact>
      <Checkbox
        className={templateStyles.includeItems}
        checked={withItems && itemCount > 0}
        disabled={itemCount === 0}
        onChange={(e) => setWithItems(e.target.checked)}
      >
        Gồm cả nội thất đã bày ({itemCount} module)
      </Checkbox>

      {templates.length === 0 ? (
        <Text type="secondary" className={uiStyles.block}>
          Chưa có mẫu. Dựng một layout rồi lưu lại để dùng lại sau.
        </Text>
      ) : (
        <Flex vertical gap={6}>
          {templates.map((t) => {
            const b = roomBounds(t.room);
            const dims = `${((b.maxX - b.minX) / 1000).toFixed(1)} × ${((b.maxY - b.minY) / 1000).toFixed(1)} m`;
            return (
              <Card key={t.id} size="small" hoverable classNames={{ body: uiStyles.compactBody }} onClick={() => applyUserTemplate(t)}>
                <Flex gap={8} align="center">
                  <PolyThumb points={t.room.points} width={48} height={36} />
                  <div className="card-body">
                    <Text strong ellipsis>{t.name}</Text>
                    <Text type="secondary" className={uiStyles.caption}>
                      {dims}{t.items.length > 0 ? ` · ${t.items.length} module` : ' · chỉ phòng'}
                    </Text>
                  </div>
                  <span onClick={(e) => e.stopPropagation()}>
                    <Popconfirm
                      title={`Xóa mẫu "${t.name}"?`}
                      okText="Xóa"
                      cancelText="Hủy"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => remove(t.id)}
                    >
                      <Button size={sz} type="text" danger title="Xóa mẫu" icon={<CloseOutlined />} />
                    </Popconfirm>
                  </span>
                </Flex>
              </Card>
            );
          })}
        </Flex>
      )}

      <Space wrap className={templateStyles.actions}>
        <Button
          size={sz}
          icon={<DownloadOutlined />}
          disabled={templates.length === 0}
          onClick={() => downloadText('layout-mau.json', serializeTemplates(templates))}
        >
          Xuất JSON
        </Button>
        <Upload
          accept="application/json,.json"
          showUploadList={false}
          beforeUpload={(file) => {
            void importFile(file);
            return false;
          }}
        >
          <Button size={sz} icon={<UploadOutlined />}>Nhập JSON</Button>
        </Upload>
      </Space>
    </section>
  );
}
