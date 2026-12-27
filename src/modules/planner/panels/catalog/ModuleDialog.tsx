import { useUiStyles, useCatalogStyles } from '../../../../styles/antd';
import { useState } from 'react';
import { nanoid } from 'nanoid';
import {
  Alert, AutoComplete, Button, Checkbox, Col, ColorPicker, Flex, Form, Input, InputNumber, Modal, Row, Select, Typography,
  Upload,
} from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { useCatalog } from '../../catalog/useCatalog';
import { useCustomModules } from '../../catalog/customModuleStore';
import { inspectGlb } from '../../catalog/assets/glb';
import { formatMb, glbTooLargeMessage, MAX_GLB_BYTES, MAX_GLB_INPUT_BYTES } from '../../catalog/assets/glbHeader';
import { fileToTexture } from '../../catalog/assets/image';
import { deleteModel, putModel } from '../../catalog/assets/modelDb';
import {
  buildModule, DIM_RANGE, ELEVATION_RANGE, HEIGHT_RANGE, makeModelRef, MAX_CATEGORY, MAX_CUSTOM, MAX_NAME,
  MODEL_ROTATIONS,
} from '../../catalog/customModules';
import { suggestDimsMm } from '../../scene/geometry/modelFit';
import type { CatalogModule } from '../../scene/types';
import { useUi } from '../../ui/store';

const { Text } = Typography;

interface Props {
  editing: CatalogModule | null; // null = thêm mới
  onClose: () => void;
}

const range = ([lo, hi]: [number, number]) => `${lo}–${hi} mm`;

type KindSel = 'furniture' | 'door' | 'window' | 'person';
const DOOR_STYLES: [string, string][] = [
  ['swing', 'Cửa đi 1 cánh'], ['double', 'Cửa đi 2 cánh'], ['sliding', 'Cửa trượt'], ['open', 'Lối đi không cánh'],
];
const WINDOW_STYLES: [string, string][] = [['sliding', 'Cửa sổ 2 ô trượt'], ['fixed', 'Cửa sổ cố định']];

interface ModelInfo {
  width: number;
  depth: number;
  height: number;
  unit: 'm' | 'cm' | 'mm';
}

export function ModuleDialog({ editing, onClose }: Props) {
  const { styles: uiStyles } = useUiStyles();
  const { styles: catalogStyles } = useCatalogStyles();
  const { modules } = useCatalog();
  const add = useCustomModules((s) => s.add);
  const update = useCustomModules((s) => s.update);

  const [name, setName] = useState(editing?.name ?? '');
  const [category, setCategory] = useState(editing?.category ?? '');
  const [mount, setMount] = useState<'floor' | 'wall'>(editing?.mount ?? 'floor');
  const [kindSel, setKindSel] = useState<KindSel>(
    editing?.kind === 'opening' ? (editing.opening?.type === 'window' ? 'window' : 'door') : editing?.kind === 'person' ? 'person' : 'furniture',
  );
  const [style, setStyle] = useState<string>(editing?.opening?.style ?? 'swing');
  const [pose, setPose] = useState<'stand' | 'sit'>(editing?.person?.pose ?? 'stand');
  const [color, setColor] = useState(editing?.person?.color ?? '#2563eb');
  const [defColor, setDefColor] = useState<string | undefined>(editing?.color);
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
          const { optimizeGlbBlob } = await import('../../catalog/assets/optimizeGlb'); // tải thư viện nén khi cần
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

    const isOpening = kindSel === 'door' || kindSel === 'window';
    const res = buildModule(
      {
        name, category, mount: kindSel === 'furniture' ? mount : isOpening ? 'wall' : 'floor',
        width: Number(width), depth: Number(depth), height: Number(height),
        elevation: kindSel === 'door' ? 0 : Number(elevation), price: Number(price || 0), texture,
        model: kindSel === 'furniture' ? model : undefined, modelRotation,
        kind: isOpening ? 'opening' : kindSel === 'person' ? 'person' : undefined,
        opening: isOpening ? { type: kindSel === 'window' ? 'window' : 'door', style: style as 'swing' } : undefined,
        person: kindSel === 'person' ? { pose, color } : undefined,
        color: kindSel === 'person' ? undefined : defColor,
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

  const isOpeningSel = kindSel === 'door' || kindSel === 'window';

  /** Đổi loại: điền sẵn kích thước thường gặp vào các ô còn trống. */
  const changeKind = (k: KindSel) => {
    setKindSel(k);
    const d =
      k === 'door' ? { w: 900, t: 150, h: 2100, e: 0, style: 'swing', cat: 'Cửa' }
      : k === 'window' ? { w: 1200, t: 150, h: 1200, e: 900, style: 'sliding', cat: 'Cửa' }
      : k === 'person' ? { w: 500, t: 300, h: 1750, e: 0, style: '', cat: 'Người' }
      : null;
    if (!d) return;
    if (!width) setWidth(String(d.w));
    if (!depth) setDepth(String(d.t));
    if (!height) setHeight(String(d.h));
    setElevation(String(d.e));
    if (d.style) setStyle(d.style);
    if (!category) setCategory(d.cat);
  };

  const numberField = (id: string, label: string, value: string, set: (v: string) => void, hint: string) => (
    <Col xs={24} sm={12}>
      <Form.Item label={label} extra={hint} htmlFor={id}>
        <InputNumber
          id={id}
          stringMode
          controls={false}
          className={uiStyles.fullWidth}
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
      <Form layout="vertical" size="middle" className={uiStyles.actions}>
        <Form.Item label="Tên" htmlFor="mod-name">
          <Input id="mod-name" value={name} maxLength={MAX_NAME} placeholder="Ví dụ: Ghế xoay văn phòng" autoFocus onChange={(e) => setName(e.target.value)} />
        </Form.Item>
        <Form.Item label="Loại module" htmlFor="mod-kind">
          <Select<KindSel>
            id="mod-kind"
            value={kindSel}
            onChange={changeKind}
            options={[
              { value: 'furniture', label: 'Nội thất' },
              { value: 'door', label: 'Cửa đi' },
              { value: 'window', label: 'Cửa sổ' },
              { value: 'person', label: 'Người (tham chiếu tỉ lệ)' },
            ]}
          />
        </Form.Item>
        {isOpeningSel && (
          <Form.Item label="Kiểu" htmlFor="mod-style" extra="Cửa nằm trên tường hoặc vách ngăn, tự đục lỗ tường ở 3D.">
            <Select id="mod-style" value={style} onChange={setStyle} options={(kindSel === 'door' ? DOOR_STYLES : WINDOW_STYLES).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
        )}
        {kindSel === 'person' && (
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item label="Tư thế" htmlFor="mod-pose">
                <Select<'stand' | 'sit'> id="mod-pose" value={pose} onChange={setPose} options={[{ value: 'stand', label: 'Đứng' }, { value: 'sit', label: 'Ngồi' }]} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Màu áo">
                <ColorPicker value={color} disabledAlpha showText onChange={(_, hex) => setColor(hex)} />
              </Form.Item>
            </Col>
          </Row>
        )}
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
          {kindSel === 'furniture' && (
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
          )}
        </Row>

        <Row gutter={12}>
          {numberField('mod-width', isOpeningSel ? 'Rộng cửa' : 'Dài (mặt trước)', width, setWidth, range(DIM_RANGE))}
          {numberField('mod-depth', isOpeningSel ? 'Độ dày tường' : 'Rộng (độ sâu)', depth, setDepth, range(DIM_RANGE))}
          {numberField('mod-height', 'Cao', height, setHeight, range(HEIGHT_RANGE))}
          {((kindSel === 'furniture' && mount === 'wall') || kindSel === 'window') &&
            numberField('mod-elevation', kindSel === 'window' ? 'Cao bệ cửa sổ' : 'Cách sàn', elevation, setElevation, range(ELEVATION_RANGE))}
          <Col xs={24} sm={12}>
            <Form.Item label="Giá" extra="để trống = 0" htmlFor="mod-price">
              <InputNumber id="mod-price" stringMode controls={false} className={uiStyles.fullWidth} value={price} suffix="₫" onChange={(v) => setPrice(v ?? '')} />
            </Form.Item>
          </Col>
        </Row>

        {kindSel !== 'person' && (
          <Form.Item
            label={isOpeningSel ? 'Màu cánh / khung (tùy chọn)' : 'Màu mặc định (tùy chọn)'}
            extra="Bỏ trống = màu theo nhóm. Mỗi module đặt trong phòng vẫn đổi màu riêng được."
          >
            <Flex gap={8} align="center">
              <ColorPicker
                value={defColor ?? '#e2e8f0'}
                disabledAlpha
                showText={() => defColor ?? 'Theo nhóm'}
                onChange={(_, hex) => setDefColor(hex)}
              />
              {defColor && <Button size="small" onClick={() => setDefColor(undefined)}>Bỏ màu</Button>}
            </Flex>
          </Form.Item>
        )}

        <div className="dlg-block" style={kindSel === 'furniture' ? undefined : { display: 'none' }}>
          <Text strong>Mô hình 3D (.glb)</Text>
          <Text type="secondary" className={catalogStyles.modelHelp}>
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
          <div className={uiStyles.alert}>
            <Checkbox checked={autoOptimize} disabled={busy} onChange={(e) => setAutoOptimize(e.target.checked)}>
              Tự động tối ưu khi tải lên (khuyên dùng)
            </Checkbox>
          </div>
          {hasModel && (
            <Text type="secondary" className={uiStyles.fieldNote}>
              {modelBlob ? `Đã chọn: ${modelName}` : 'Đang dùng mô hình đã tải lên'}
            </Text>
          )}
          {modelNote && <Text type="success" className={uiStyles.note}>{modelNote}</Text>}
          {modelInfo && (
            <Text type="secondary" className={uiStyles.note}>
              Kích thước gốc ≈ {modelInfo.width} × {modelInfo.depth} × {modelInfo.height} mm (đoán theo đơn vị {modelInfo.unit}).{' '}
              <Button type="link" size="small" className={catalogStyles.inlineLink} onClick={() => fillDims(modelInfo)}>
                Dùng làm Dài × Rộng × Cao
              </Button>
            </Text>
          )}
          {hasModel && (
            <Form.Item
              label="Hướng mặt trước của mô hình"
              extra="Nếu mô hình quay sai hướng so với mặt trước ở 2D, đổi giá trị này."
              className={catalogStyles.orientationField}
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
            {texture ? <img src={texture} alt="Ảnh mặt trước" /> : <Text type="secondary" className={uiStyles.caption}>Chưa có ảnh</Text>}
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
            <Text type="secondary" className={uiStyles.fieldNote}>
              Ảnh dùng làm hình đại diện trong thư viện, và dán lên mặt trước khối hộp khi chưa có mô hình 3D.
            </Text>
          </div>
        </div>

        {error && <Alert type="error" showIcon title={error} className={uiStyles.alert} />}
      </Form>
    </Modal>
  );
}
