import { useState } from 'react';
import { nanoid } from 'nanoid';
import { Alert, AutoComplete, Button, Checkbox, Col, Form, Input, InputNumber, Modal, Row, Select, Typography, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { useCatalog } from '../catalog/useCatalog';
import { useCustomModules } from '../catalog/customModuleStore';
import { inspectGlb } from '../catalog/glb';
import { formatMb, glbTooLargeMessage, MAX_GLB_BYTES, MAX_GLB_INPUT_BYTES } from '../catalog/glbHeader';
import { fileToTexture } from '../catalog/image';
import { deleteModel, putModel } from '../catalog/modelDb';
import {
  buildModule, DIM_RANGE, ELEVATION_RANGE, HEIGHT_RANGE, makeModelRef, MAX_CATEGORY, MAX_CUSTOM, MAX_NAME,
  MODEL_ROTATIONS,
} from '../catalog/customModules';
import { suggestDimsMm } from '../scene/modelFit';
import type { CatalogModule } from '../scene/types';
import { useUi } from '../ui/store';

const { Text } = Typography;

interface Props {
  editing: CatalogModule | null; // null = thêm mới
  onClose: () => void;
}

const range = ([lo, hi]: [number, number]) => `${lo}–${hi} mm`;

interface ModelInfo {
  width: number;
  depth: number;
  height: number;
  unit: 'm' | 'cm' | 'mm';
}

export function ModuleDialog({ editing, onClose }: Props) {
  const { modules } = useCatalog();
  const add = useCustomModules((s) => s.add);
  const update = useCustomModules((s) => s.update);

  const [name, setName] = useState(editing?.name ?? '');
  const [category, setCategory] = useState(editing?.category ?? '');
  const [mount, setMount] = useState<'floor' | 'wall'>(editing?.mount ?? 'floor');
  const [width, setWidth] = useState(String(editing?.size.width ?? ''));
  const [depth, setDepth] = useState(String(editing?.size.depth ?? ''));
  const [height, setHeight] = useState(String(editing?.size.height ?? ''));
  const [elevation, setElevation] = useState(String(editing?.defaultElevation ?? 900));
  const [price, setPrice] = useState(String(editing?.price ?? ''));
  const [texture, setTexture] = useState<string | undefined>(editing?.texture);
  const [modelBlob, setModelBlob] = useState<Blob | null>(null);
  const [modelName, setModelName] = useState('');
  const [modelNote, setModelNote] = useState<string | null>(null);
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [autoOptimize, setAutoOptimize] = useState(true);
  const [removeModel, setRemoveModel] = useState(false);
  const [modelRotation, setModelRotation] = useState<number>(editing?.modelRotation ?? 0);
  const [stage, setStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const hasModel = !removeModel && (modelBlob !== null || Boolean(editing?.model));
  const categories = [...new Set(modules.map((m) => m.category))];

  const handlePhoto = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      setTexture(await fileToTexture(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được ảnh');
    } finally {
      setBusy(false);
    }
  };

  const fillDims = (info: ModelInfo) => {
    setWidth(String(info.width));
    setDepth(String(info.depth));
    setHeight(String(info.height));
  };

  const handleModel = async (file: File) => {
    setBusy(true);
    setError(null);
    setStage('Đang đọc mô hình…');
    try {
      const limit = autoOptimize ? MAX_GLB_INPUT_BYTES : MAX_GLB_BYTES;
      if (file.size > limit) throw new Error(glbTooLargeMessage(file.size, limit));

      let blob: Blob = file;
      let note: string | null = null;
      let size: [number, number, number] | null = null;

      if (autoOptimize) {
        try {
          const { optimizeGlbBlob } = await import('../catalog/optimizeGlb'); // tải thư viện nén khi cần
          const { blob: optimized } = await optimizeGlbBlob(file, setStage);
          setStage('Đang kiểm tra kết quả…');
          const optimizedSize = await inspectGlb(optimized); // chắc chắn bản đã tối ưu mở được
          if (optimized.size < file.size && optimized.size <= MAX_GLB_BYTES) {
            blob = optimized;
            size = optimizedSize;
            note = `Đã tự tối ưu: ${formatMb(file.size)} → ${formatMb(optimized.size)} MB`;
          }
        } catch (err) {
          console.warn('Tối ưu GLB thất bại, dùng file gốc', err);
          note = 'Không tối ưu được file này, đang dùng file gốc';
        }
      }
      if (blob === file && file.size > MAX_GLB_BYTES) {
        throw new Error(`${glbTooLargeMessage(file.size)} (không tự tối ưu được file này)`);
      }
      if (!size) {
        setStage('Đang kiểm tra mô hình…');
        size = await inspectGlb(blob);
      }

      const info: ModelInfo = suggestDimsMm(size);
      setModelBlob(blob);
      setModelName(file.name);
      setModelNote(note);
      setModelInfo(info);
      setRemoveModel(false);
      if (!width && !depth && !height) fillDims(info); // form còn trống thì điền luôn
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được mô hình');
    } finally {
      setBusy(false);
      setStage('');
    }
  };

  const save = async () => {
    setError(null);
    if (!editing && useCustomModules.getState().modules.length >= MAX_CUSTOM) {
      return setError(`Tối đa ${MAX_CUSTOM} module tự thêm, hãy xóa bớt`);
    }
    const id = editing?.id ?? `custom-${nanoid(8)}`;
    let model = removeModel ? undefined : editing?.model;
    if (modelBlob) model = makeModelRef(id); // ref mới => làm mới cache khi đổi file

    const res = buildModule(
      {
        name, category, mount,
        width: Number(width), depth: Number(depth), height: Number(height),
        elevation: Number(elevation), price: Number(price || 0), texture,
        model, modelRotation,
      },
      id,
    );
    if (!res.ok) return setError(res.error);

    setBusy(true);
    try {
      if (modelBlob) await putModel(id, modelBlob);
      else if (removeModel && editing?.model) await deleteModel(id);
    } catch {
      setBusy(false);
      return setError('Không lưu được mô hình (bộ nhớ trình duyệt đầy hoặc bị chặn)');
    }
    if (editing) update(res.module);
    else add(res.module);
    useUi.getState().showToast(editing ? `Đã cập nhật "${res.module.name}"` : `Đã thêm "${res.module.name}" vào thư viện`);
    onClose();
  };

  const numberField = (id: string, label: string, value: string, set: (v: string) => void, hint: string) => (
    <Col xs={24} sm={12}>
      <Form.Item label={label} extra={hint} htmlFor={id}>
        <InputNumber
          id={id}
          stringMode
          controls={false}
          style={{ width: '100%' }}
          value={value}
          suffix={hint.includes('mm') ? 'mm' : undefined}
          onChange={(v) => set(v ?? '')}
        />
      </Form.Item>
    </Col>
  );

  return (
    <Modal
      open
      title={editing ? 'Sửa module' : 'Thêm module mới'}
      okText={editing ? 'Lưu thay đổi' : 'Thêm vào thư viện'}
      cancelText="Hủy"
      confirmLoading={busy}
      mask={{ closable: false }} // tránh mất dữ liệu đã nhập khi bấm nhầm ra ngoài
      width={540}
      onOk={save}
      onCancel={onClose}
    >
      <Form layout="vertical" size="middle" style={{ marginTop: 12 }}>
        <Form.Item label="Tên" htmlFor="mod-name">
          <Input id="mod-name" value={name} maxLength={MAX_NAME} placeholder="Ví dụ: Ghế xoay văn phòng" autoFocus onChange={(e) => setName(e.target.value)} />
        </Form.Item>
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item label="Nhóm" htmlFor="mod-category">
              <AutoComplete
                id="mod-category"
                value={category}
                maxLength={MAX_CATEGORY}
                placeholder="Chọn hoặc gõ nhóm mới"
                options={categories.map((c) => ({ value: c }))}
                onChange={setCategory}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item label="Cách lắp" htmlFor="mod-mount">
              <Select<'floor' | 'wall'>
                id="mod-mount"
                value={mount}
                onChange={setMount}
                options={[{ value: 'floor', label: 'Đứng sàn' }, { value: 'wall', label: 'Treo tường' }]}
              />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          {numberField('mod-width', 'Dài (mặt trước)', width, setWidth, range(DIM_RANGE))}
          {numberField('mod-depth', 'Rộng (độ sâu)', depth, setDepth, range(DIM_RANGE))}
          {numberField('mod-height', 'Cao', height, setHeight, range(HEIGHT_RANGE))}
          {mount === 'wall' && numberField('mod-elevation', 'Cách sàn', elevation, setElevation, range(ELEVATION_RANGE))}
          <Col xs={24} sm={12}>
            <Form.Item label="Giá" extra="để trống = 0" htmlFor="mod-price">
              <InputNumber id="mod-price" stringMode controls={false} style={{ width: '100%' }} value={price} suffix="₫" onChange={(v) => setPrice(v ?? '')} />
            </Form.Item>
          </Col>
        </Row>

        <div className="dlg-block">
          <Text strong>Mô hình 3D (.glb)</Text>
          <Text type="secondary" style={{ display: 'block', margin: '4px 0 8px', fontSize: 12 }}>
            Có mô hình thì 3D hiển thị đúng hình dáng thật (ghế, sofa...) thay vì khối hộp. Mô hình tự co giãn cho vừa Dài × Rộng × Cao.
          </Text>
          <Upload
            accept=".glb,model/gltf-binary"
            showUploadList={false}
            disabled={busy}
            beforeUpload={(file) => {
              void handleModel(file);
              return false;
            }}
          >
            <Button icon={<UploadOutlined />} loading={busy && stage !== ''} disabled={busy}>
              {busy && stage ? stage : hasModel ? 'Đổi mô hình' : 'Tải file .glb'}
            </Button>
          </Upload>
          {hasModel && (
            <Button
              type="link"
              danger
              size="small"
              onClick={() => { setModelBlob(null); setModelInfo(null); setModelNote(null); setRemoveModel(true); }}
            >
              Bỏ mô hình
            </Button>
          )}
          <div style={{ marginTop: 8 }}>
            <Checkbox checked={autoOptimize} disabled={busy} onChange={(e) => setAutoOptimize(e.target.checked)}>
              Tự động tối ưu khi tải lên (khuyên dùng)
            </Checkbox>
          </div>
          {hasModel && (
            <Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
              {modelBlob ? `Đã chọn: ${modelName}` : 'Đang dùng mô hình đã tải lên'}
            </Text>
          )}
          {modelNote && <Text type="success" style={{ display: 'block', fontSize: 12 }}>{modelNote}</Text>}
          {modelInfo && (
            <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              Kích thước gốc ≈ {modelInfo.width} × {modelInfo.depth} × {modelInfo.height} mm (đoán theo đơn vị {modelInfo.unit}).{' '}
              <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => fillDims(modelInfo)}>
                Dùng làm Dài × Rộng × Cao
              </Button>
            </Text>
          )}
          {hasModel && (
            <Form.Item
              label="Hướng mặt trước của mô hình"
              extra="Nếu mô hình quay sai hướng so với mặt trước ở 2D, đổi giá trị này."
              style={{ margin: '10px 0 0' }}
            >
              <Select<number>
                value={modelRotation}
                onChange={setModelRotation}
                options={MODEL_ROTATIONS.map((r) => ({ value: r, label: r === 0 ? '0° (mặc định)' : `Xoay ${r}°` }))}
              />
            </Form.Item>
          )}
        </div>

        <div className="dlg-photo">
          <div className="dlg-preview">
            {texture ? <img src={texture} alt="Ảnh mặt trước" /> : <Text type="secondary" style={{ fontSize: 12 }}>Chưa có ảnh</Text>}
          </div>
          <div>
            <Upload
              accept="image/png,image/jpeg,image/webp"
              showUploadList={false}
              disabled={busy}
              beforeUpload={(file) => {
                void handlePhoto(file);
                return false;
              }}
            >
              <Button icon={<UploadOutlined />} disabled={busy}>{texture ? 'Đổi ảnh' : 'Tải ảnh mặt trước'}</Button>
            </Upload>
            {texture && (
              <Button type="link" danger size="small" onClick={() => setTexture(undefined)}>Bỏ ảnh</Button>
            )}
            <Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
              Ảnh dùng làm hình đại diện trong thư viện, và dán lên mặt trước khối hộp khi chưa có mô hình 3D.
            </Text>
          </div>
        </div>

        {error && <Alert type="error" showIcon title={error} style={{ marginTop: 8 }} />}
      </Form>
    </Modal>
  );
}
