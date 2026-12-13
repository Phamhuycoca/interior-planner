import { useMemo, useState } from 'react';
import { Button, Card, ColorPicker, Flex, Segmented, Select, Space, Typography } from 'antd';
import {
  AlignLeftOutlined, DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined, RotateRightOutlined, SwapOutlined,
  AlignLeftOutlined, DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined, RotateRightOutlined, SwapOutlined,
} from '@ant-design/icons';
import { useCatalog } from '../catalog/useCatalog';
import {
  addPartition, alignSelectedToWall, applyRoomLayout, applyRoomTemplate, clearItemPaint, convertToPoly, flipOpening,
  insertOutlineVertex, paintItemRegion, paintRoomRegion,
  removeOutlineVertex, removePartition, removeSelected, resizeItem, rotateSelected, rotateSelectedBy,
  setItemColor, setItemRotation, setModuleColor, setOutlineEdgeLength, setOutlineVertex, setPartitionLength, toggleHinge,
  updatePartition,
  setItemColor, setItemRotation, setModuleColor, setOutlineEdgeLength, setOutlineVertex, setPartitionLength, toggleHinge,
  updatePartition,
} from '../scene/actions';
import { itemLimits } from '../scene/limits';
import { buildRoomPoints, layoutLimits, ROOM_TEMPLATES } from '../scene/roomTemplates';
import { DEFAULT_FLOOR, DEFAULT_WALL, SWATCHES, shade } from '../scene/palette';
import { regionsFor } from '../scene/paint';
import { MAX_RADIUS, MAX_THICKNESS, MIN_THICKNESS, outlineEdges, partitionLength } from '../scene/roomShape';
import { useScene } from '../scene/store';
import type { CatalogModule, OutlineVertex, Placement, RoomLayout } from '../scene/types';
import type { CatalogModule, OutlineVertex, Placement, RoomLayout } from '../scene/types';
import { MiniNumField, NumField } from '../ui/NumField';
import { useUi } from '../ui/store';
import { useControlSize } from '../ui/useMedia';
import { colorFor } from '../view3d/colors';
import { useModelRegions } from '../view3d/regions';
import { PolyThumb } from './PolyThumb';
import { UserTemplatesSection } from './UserTemplatesSection';

const { Text, Title } = Typography;
const m = (mm: number) => mm / 1000;
const mm = (v: number) => Math.round(v * 1000);
const rangeText = (r: [number, number], unit = 'mm') => `${r[0]}–${r[1]} ${unit}`;

function SelectField<T extends string>({
  label, value, options, onChange,
}: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const sz = useControlSize();
  return (
    <div className="field">
      <div className="field-row">
        <span className="lbl">{label}</span>
        <Select<T>
          size={sz}
          style={{ flex: 1 }}
          value={value}
          onChange={onChange}
          options={options.map(([v, text]) => ({ value: v, label: text }))}
        />
      </div>
    </div>
  );
}

/** Phòng vẽ tự do: sửa từng đỉnh (tọa độ, bo góc) và chiều dài từng cạnh bằng số. */
function PolygonEditor({ vertices }: { vertices: OutlineVertex[] }) {
  const sz = useControlSize();
  const sel = useUi((s) => s.selVertex);
  const selectVertex = useUi((s) => s.selectVertex);
  const edges = outlineEdges(vertices);
  const n = vertices.length;

  return (
    <>
      <Flex justify="space-between" align="center" style={{ marginTop: 12 }}>
        <Text strong>Đỉnh ({n})</Text>
        <Button
          size={sz}
          icon={<PlusOutlined />}
          onClick={() => {
            const edge = sel ?? n - 1;
            if (insertOutlineVertex(edge)) selectVertex(edge + 1);
          }}
        >
          Thêm đỉnh
        </Button>
      </Flex>
      <Text type="secondary" style={{ display: 'block', fontSize: 12, margin: '2px 0 6px' }}>
        X, Y tính bằng m. R là bán kính bo góc (mm), 0 = góc nhọn.
      </Text>
      <Flex vertical gap={6}>
        {vertices.map((v, i) => (
          <Card
            key={i}
            size="small"
            styles={{ body: { padding: 6 } }}
            style={sel === i ? { borderColor: '#0f766e', boxShadow: '0 0 0 1px #0f766e' } : undefined}
            onClick={() => selectVertex(i)}
          >
            <Flex justify="space-between" align="center" style={{ marginBottom: 4 }}>
              <Text strong style={{ fontSize: 12 }}>Đỉnh {i + 1}</Text>
              <Button
                size={sz}
                type="text"
                danger
                title="Xóa đỉnh"
                disabled={n <= 3}
                icon={<DeleteOutlined />}
                onClick={(e) => {
                  e.stopPropagation();
                  removeOutlineVertex(i);
                }}
              />
            </Flex>
            <Flex gap={4}>
              <MiniNumField ariaLabel={`Đỉnh ${i + 1} X`} prefix="X" unit="m" decimals={2} value={m(v.x)} min={-100} max={100}
                onCommit={(x) => setOutlineVertex(i, { x: mm(x) })} />
              <MiniNumField ariaLabel={`Đỉnh ${i + 1} Y`} prefix="Y" unit="m" decimals={2} value={m(v.y)} min={-100} max={100}
                onCommit={(y) => setOutlineVertex(i, { y: mm(y) })} />
              <MiniNumField ariaLabel={`Đỉnh ${i + 1} bo góc`} prefix="R" unit="mm" value={v.radius ?? 0} min={0} max={MAX_RADIUS}
                onCommit={(r) => setOutlineVertex(i, { radius: r })} />
            </Flex>
          </Card>
        ))}
      </Flex>

      <Text strong style={{ display: 'block', margin: '12px 0 6px' }}>Chiều dài các cạnh</Text>
      {edges.map((e, i) => (
        <NumField key={i} label={`Cạnh ${i + 1}→${((i + 1) % n) + 1}`} unit="m" decimals={2} value={m(e.length)} min={0.3} max={60}
          onCommit={(len) => setOutlineEdgeLength(i, mm(len))} />
      ))}
    </>
  );
}

function RoomSection() {
  const sz = useControlSize();
  const room = useScene((s) => s.scene.room);
  const roomEdit = useUi((s) => s.roomEdit);
  const setRoomEdit = useUi((s) => s.setRoomEdit);
  const layout = room.layout;
  const apply = (patch: Partial<RoomLayout>) => layout && applyRoomLayout({ ...layout, ...patch } as RoomLayout);
  const lim = layout && layout.kind !== 'poly' ? layoutLimits(layout) : null;
  const toM = (r: [number, number]): [number, number] => [m(r[0]), m(r[1])];

  return (
    <section>
      <Title level={5}>Mẫu có sẵn</Title>
      <div className="tpl-grid">
        {ROOM_TEMPLATES.map((t) => (
          <Card
            key={t.id}
            size="small"
            hoverable
            role="button"
            tabIndex={0}
            styles={{ body: { padding: 6, textAlign: 'center' } }}
            onClick={() => applyRoomTemplate(t)}
            onKeyDown={(e) => e.key === 'Enter' && applyRoomTemplate(t)}
          >
            <PolyThumb points={buildRoomPoints(t.layout)} />
            <div><Text style={{ fontSize: 12 }}>{t.name}</Text></div>
          </Card>
        ))}
      </div>

      <Title level={5} style={{ marginTop: 16 }}>Hình dạng phòng</Title>
      <Button
        block
        size={sz}
        type={roomEdit ? 'primary' : 'default'}
        icon={<EditOutlined />}
        onClick={() => setRoomEdit(!roomEdit)}
      >
        {roomEdit ? 'Đang sửa trên 2D (bấm để thoát)' : 'Sửa hình phòng trên 2D'}
      </Button>

      {layout?.kind === 'poly' ? (
        <PolygonEditor vertices={layout.vertices} />
      ) : layout && lim ? (
        <>
          <div style={{ height: 8 }} />
          <NumField label="Dài" unit="m" decimals={2} value={m(layout.width)} min={m(lim.width[0])} max={m(lim.width[1])}
            onCommit={(v) => apply({ width: mm(v) })} />
          <NumField label="Rộng" unit="m" decimals={2} value={m(layout.depth)} min={m(lim.depth[0])} max={m(lim.depth[1])}
            onCommit={(v) => apply({ depth: mm(v) })} />
          {layout.kind !== 'rect' && lim.notchWidth && lim.notchDepth && (
            <>
              <NumField label={layout.kind === 'L' ? 'Khuyết dài' : 'Khe rộng'} unit="m" decimals={2}
                value={m(layout.notchWidth)} min={toM(lim.notchWidth)[0]} max={toM(lim.notchWidth)[1]}
                onCommit={(v) => apply({ notchWidth: mm(v) })} />
              <NumField label={layout.kind === 'L' ? 'Khuyết sâu' : 'Khe sâu'} unit="m" decimals={2}
                value={m(layout.notchDepth)} min={toM(lim.notchDepth)[0]} max={toM(lim.notchDepth)[1]}
                onCommit={(v) => apply({ notchDepth: mm(v) })} />
            </>
          )}
          {layout.kind === 'L' && (
            <SelectField label="Góc khuyết" value={layout.corner}
              options={[['tl', 'Trên trái'], ['tr', 'Trên phải'], ['bl', 'Dưới trái'], ['br', 'Dưới phải']]}
              onChange={(corner) => apply({ corner })} />
          )}
          {layout.kind === 'U' && (
            <SelectField label="Khe ở" value={layout.opening}
              options={[['top', 'Phía trên'], ['bottom', 'Phía dưới']]}
              onChange={(opening) => apply({ opening })} />
          )}
          <Text type="secondary" style={{ display: 'block', fontSize: 12, margin: '6px 0' }}>
            Muốn thêm đỉnh, cạnh xiên hoặc bo góc: chuyển sang vẽ tự do (giữ nguyên hình hiện tại).
          </Text>
          <Button size={sz} onClick={convertToPoly}>Chuyển sang vẽ tự do</Button>
        </>
      ) : (
        <Text type="secondary" style={{ display: 'block', marginTop: 6 }}>Phòng tùy chỉnh. Chọn một mẫu ở trên để bắt đầu.</Text>
      )}
      <RoomPaintSection />
      <div style={{ height: 8 }} />
      <NumField label="Cao trần" unit="m" decimals={2} value={m(room.height)} min={2} max={5}
        onCommit={(v) => (layout ? applyRoomLayout(layout, mm(v)) : undefined)} />
    </section>
  );
}

/** Vách ngăn chia phòng: chặn nội thất, hiện ở 2D và 3D. */
function PartitionsSection() {
  const sz = useControlSize();
  const room = useScene((s) => s.scene.room);
  const sel = useUi((s) => s.selPartition);
  const selectPartition = useUi((s) => s.selectPartition);
  const parts = room.partitions ?? [];

  return (
    <section>
      <Flex justify="space-between" align="center" style={{ marginTop: 16 }}>
        <Title level={5} style={{ margin: 0 }}>Vách ngăn ({parts.length})</Title>
        <Button
          size={sz}
          icon={<PlusOutlined />}
          onClick={() => {
            useUi.getState().setRoomEdit(true);
            addPartition();
          }}
        >
          Thêm vách
        </Button>
      </Flex>
      <Text type="secondary" style={{ display: 'block', fontSize: 12, margin: '4px 0 6px' }}>
        Vách chặn nội thất. Kéo hai đầu vách trên 2D (bật "Sửa hình phòng") hoặc nhập số.
      </Text>
      <Flex vertical gap={6}>
        {parts.map((w, i) => (
          <Card
            key={w.id}
            size="small"
            styles={{ body: { padding: 6 } }}
            style={sel === w.id ? { borderColor: '#d97706', boxShadow: '0 0 0 1px #d97706' } : undefined}
            onClick={() => selectPartition(w.id)}
          >
            <Flex justify="space-between" align="center">
              <Text strong style={{ fontSize: 12 }}>Vách {i + 1}</Text>
              <Button
                size={sz}
                type="text"
                danger
                title="Xóa vách"
                icon={<DeleteOutlined />}
                onClick={(e) => {
                  e.stopPropagation();
                  removePartition(w.id);
                }}
              />
            </Flex>
            <NumField label="Dài" unit="m" decimals={2} value={m(partitionLength(w))} min={0.3} max={60}
              onCommit={(v) => setPartitionLength(w.id, mm(v))} />
            <NumField label="Dày" unit="mm" value={w.thickness} min={MIN_THICKNESS} max={MAX_THICKNESS}
              onCommit={(v) => updatePartition(w.id, { thickness: v })} />
            <NumField label="Cao" unit="mm" value={w.height ?? room.height} min={100} max={room.height}
              hint="Mặc định cao tới trần. Thấp hơn = vách lửng."
              onCommit={(v) => updatePartition(w.id, { height: v === room.height ? undefined : v })} />
            <Text type="secondary" style={{ fontSize: 12 }}>Hai đầu (m)</Text>
            <Flex gap={4} style={{ marginTop: 2 }}>
              <MiniNumField ariaLabel={`Vách ${i + 1} đầu A X`} prefix="Ax" unit="m" decimals={2} value={m(w.a.x)} min={-100} max={100}
                onCommit={(v) => updatePartition(w.id, { a: { x: mm(v), y: w.a.y } })} />
              <MiniNumField ariaLabel={`Vách ${i + 1} đầu A Y`} prefix="Ay" unit="m" decimals={2} value={m(w.a.y)} min={-100} max={100}
                onCommit={(v) => updatePartition(w.id, { a: { x: w.a.x, y: mm(v) } })} />
            </Flex>
            <Flex gap={4} style={{ marginTop: 4 }}>
              <MiniNumField ariaLabel={`Vách ${i + 1} đầu B X`} prefix="Bx" unit="m" decimals={2} value={m(w.b.x)} min={-100} max={100}
                onCommit={(v) => updatePartition(w.id, { b: { x: mm(v), y: w.b.y } })} />
              <MiniNumField ariaLabel={`Vách ${i + 1} đầu B Y`} prefix="By" unit="m" decimals={2} value={m(w.b.y)} min={-100} max={100}
                onCommit={(v) => updatePartition(w.id, { b: { x: w.b.x, y: mm(v) } })} />
            </Flex>
          </Card>
        ))}
      </Flex>
    </section>
  );
}

/** Màu mặc định của một vùng khi chưa tô riêng (để hiển thị chấm màu cạnh tên vùng). */
function defaultRegionColor(item: Placement, mod: CatalogModule | undefined, id: string): string {
  const base = item.color ?? mod?.color ?? colorFor(mod?.category);
  if (item.kind === 'person') return id === 'shirt' ? (item.color ?? mod?.person?.color ?? '#64748b') : id === 'pants' ? '#334155' : '#f1c27d';
  if (item.kind === 'opening') {
    if (mod?.opening?.type === 'window') return id === 'glass' ? '#93c5fd' : (item.color ?? mod?.color ?? '#e7e5e4');
    return id === 'leaf' ? (item.color ?? mod?.color ?? '#b45309') : '#e7e5e4';
  }
  if (mod?.model) return item.color ?? '#ffffff';
  const body = item.paint?.body ?? base;
  return id === 'body' ? base : id === 'front' ? shade(body, 0.07) : body;
}

/**
 * Chọn màu cho module đang chọn. "Cả module": một màu cho tất cả; "Theo vùng": chọn vùng (thân, mặt trước, mặt trên,
 * chân đế... hoặc từng vật liệu của mô hình GLB) rồi chọn màu cho vùng đó. Cũng có thể tô trực tiếp trong 3D (nút Tô màu).
 */
function ColorSection({ item, mod }: { item: Placement; mod?: CatalogModule }) {
  const sz = useControlSize();
  const same = useScene((s) => s.scene.items.filter((i) => i.moduleId === item.moduleId).length);
  const glb = useModelRegions((s) => (mod?.model ? s.byModel[mod.model] : undefined));
  const regions = useMemo(() => regionsFor(item, mod, glb ?? []), [item, mod, glb]);
  const paintRegion = useUi((s) => s.paintRegion);
  const setPaintRegion = useUi((s) => s.setPaintRegion);
  const setPaintColor = useUi((s) => s.setPaintColor);
  const [mode, setMode] = useState<'all' | 'region'>(item.paint ? 'region' : 'all');
  const active = regions.find((r) => r.id === paintRegion)?.id ?? regions[0]?.id ?? null;
  const byRegion = mode === 'region' && active !== null;
  const fallback = item.kind === 'person' ? (mod?.person?.color ?? '#64748b') : (mod?.color ?? colorFor(mod?.category));
  const name = mod?.name ?? item.moduleId;
  const label = item.kind === 'person' ? 'Màu áo' : item.kind === 'opening' ? (mod?.opening?.type === 'window' ? 'Màu khung' : 'Màu cánh cửa') : 'Màu sắc';
  const current = byRegion ? (item.paint?.[active as string] ?? defaultRegionColor(item, mod, active as string)) : (item.color ?? fallback);
  const selectedHex = byRegion ? item.paint?.[active as string] : item.color;

  const pick = (hex: string) => {
    setPaintColor(hex); // đồng bộ với cọ ở chế độ Tô màu
    if (byRegion) paintItemRegion(item.id, active as string, hex);
    else setItemColor(item.id, hex);
  };

  return (
    <div style={{ margin: '8px 0 4px' }}>
      <Flex justify="space-between" align="center" style={{ marginBottom: 4 }}>
        <Text strong>{label}</Text>
        <Segmented
          size="small"
          value={mode}
          onChange={(v) => setMode(v as 'all' | 'region')}
          options={[{ label: 'Cả module', value: 'all' }, { label: 'Theo vùng', value: 'region' }]}
        />
      </Flex>

      {mode === 'region' && (
        regions.length === 0 ? (
          <Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 6 }}>
            Mô hình 3D chưa tải xong. Mở chế độ 2D + 3D để xem danh sách vùng (vật liệu) của mô hình.
          </Text>
        ) : (
          <div className="region-chips" role="group" aria-label="Vùng tô màu">
            {regions.map((r) => (
              <button
                key={r.id}
                type="button"
                className={r.id === active ? 'region-chip active' : 'region-chip'}
                aria-pressed={r.id === active}
                onClick={() => setPaintRegion(r.id)}
              >
                <span className="dot" style={{ background: item.paint?.[r.id] ?? defaultRegionColor(item, mod, r.id) }} />
                {r.name}
              </button>
            ))}
          </div>
        )
      )}

      <div className="swatches" role="group" aria-label="Bảng màu">
        {SWATCHES.map((sw) => (
          <button
            key={sw.hex}
            type="button"
            className={selectedHex === sw.hex ? 'swatch active' : 'swatch'}
            style={{ background: sw.hex }}
            title={sw.name}
            aria-label={sw.name}
            aria-pressed={selectedHex === sw.hex}
            onClick={() => pick(sw.hex)}
          />
        ))}
      </div>
      <Flex gap={8} align="center" wrap style={{ marginTop: 6 }}>
        <ColorPicker size="small" disabledAlpha showText value={current} onChangeComplete={(c) => pick(c.toHexString())} />
        {byRegion && (
          <>
            <Button size={sz} disabled={!item.paint?.[active as string]} onClick={() => paintItemRegion(item.id, active as string, undefined)}>
              Bỏ màu vùng này
            </Button>
            <Button size={sz} disabled={!item.paint} onClick={() => clearItemPaint(item.id)}>
              Bỏ hết màu vùng
            </Button>
          </>
        )}
        <Button size={sz} disabled={!item.color && !item.paint} onClick={() => setItemColor(item.id, undefined)}>
          Màu mặc định
        </Button>
        {!byRegion && same > 1 && (
          <Button
            size={sz}
            onClick={() => {
              const n = setModuleColor(item.moduleId, item.color);
              if (n > 0) useUi.getState().showToast(`Đã đổi màu ${n} ${name}`);
            }}
          >
            Áp dụng cho cả {same} {name}
          </Button>
        )}
      </Flex>
    </div>
  );
}

/** Màu sàn và tường (tất cả). Muốn tô riêng từng tường/vách thì dùng chế độ Tô màu trong 3D. */
function RoomPaintSection() {
  const sz = useControlSize();
  const room = useScene((s) => s.scene.room);
  const hasWallPaint = Boolean(room.paint?.wall || room.paint?.walls);
  return (
    <div style={{ margin: '12px 0 4px' }}>
      <Text strong style={{ display: 'block', marginBottom: 6 }}>Màu sàn và tường</Text>
      <Flex align="center" gap={8} style={{ marginBottom: 6 }}>
        <span className="lbl" style={{ width: 90, color: '#475569', fontSize: 13 }}>Sàn</span>
        <ColorPicker size="small" disabledAlpha showText value={room.paint?.floor ?? DEFAULT_FLOOR}
          onChangeComplete={(c) => paintRoomRegion({ kind: 'floor' }, c.toHexString())} />
        <Button size={sz} aria-label="Sàn: màu mặc định" disabled={!room.paint?.floor} onClick={() => paintRoomRegion({ kind: 'floor' }, undefined)}>
          Mặc định
        </Button>
      </Flex>
      <Flex align="center" gap={8} style={{ marginBottom: 6 }}>
        <span className="lbl" style={{ width: 90, color: '#475569', fontSize: 13 }}>Tường (tất cả)</span>
        <ColorPicker size="small" disabledAlpha showText value={room.paint?.wall ?? DEFAULT_WALL}
          onChangeComplete={(c) => paintRoomRegion({ kind: 'walls' }, c.toHexString())} />
        <Button size={sz} aria-label="Tường: màu mặc định" disabled={!hasWallPaint} onClick={() => paintRoomRegion({ kind: 'walls' }, undefined)}>
          Mặc định
        </Button>
      </Flex>
      <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
        Tô riêng từng tường hoặc vách: bật "Tô màu" trên thanh công cụ rồi bấm vào tường trong 3D.
      </Text>
    </div>
  );
}

function ModuleSection() {
  const sz = useControlSize();
  const room = useScene((s) => s.scene.room);
  const item = useScene((s) => s.scene.items.find((i) => i.id === s.selectedId) ?? null);
  const { byId } = useCatalog();
  if (!item) {
    return (
      <section>
        <Title level={5}>Module</Title>
        <Text type="secondary">Chọn một module (ở 2D hoặc 3D) để nhập kích thước.</Text>
      </section>
    );
  }
  const mod = byId.get(item.moduleId);
  const lim = itemLimits(mod, item, room.height);
  const isWall = mod?.mount === 'wall';
  const isOpening = item.kind === 'opening';
  const isWindow = mod?.opening?.type === 'window';
  const isOpening = item.kind === 'opening';
  const isWindow = mod?.opening?.type === 'window';

  return (
    <section>
      <Title level={5}>{isOpening ? (isWindow ? 'Cửa sổ đã chọn' : 'Cửa đã chọn') : item.kind === 'person' ? 'Người đã chọn' : 'Module đã chọn'}</Title>
      <Title level={5}>{isOpening ? (isWindow ? 'Cửa sổ đã chọn' : 'Cửa đã chọn') : item.kind === 'person' ? 'Người đã chọn' : 'Module đã chọn'}</Title>
      <Text strong style={{ display: 'block', marginBottom: 8 }}>{mod?.name ?? item.moduleId}</Text>
      <NumField label={isOpening ? 'Rộng cửa' : 'Dài'} unit="mm" value={item.width} min={lim.width[0]} max={lim.width[1]}
        hint={isOpening ? `Chiều ngang ô cửa · ${rangeText(lim.width)}` : `Chiều mặt trước · ${rangeText(lim.width)}`}
        onCommit={(v) => resizeItem(item.id, { width: v })} />
      {!isOpening && (
        <NumField label="Rộng" unit="mm" value={item.depth} min={lim.depth[0]} max={lim.depth[1]}
          hint={`Độ sâu · ${rangeText(lim.depth)}`} onCommit={(v) => resizeItem(item.id, { depth: v })} />
      )}
      <NumField label={isOpening ? 'Rộng cửa' : 'Dài'} unit="mm" value={item.width} min={lim.width[0]} max={lim.width[1]}
        hint={isOpening ? `Chiều ngang ô cửa · ${rangeText(lim.width)}` : `Chiều mặt trước · ${rangeText(lim.width)}`}
        onCommit={(v) => resizeItem(item.id, { width: v })} />
      {!isOpening && (
        <NumField label="Rộng" unit="mm" value={item.depth} min={lim.depth[0]} max={lim.depth[1]}
          hint={`Độ sâu · ${rangeText(lim.depth)}`} onCommit={(v) => resizeItem(item.id, { depth: v })} />
      )}
      <NumField label="Cao" unit="mm" value={item.height} min={lim.height[0]} max={lim.height[1]}
        hint={rangeText(lim.height)} onCommit={(v) => resizeItem(item.id, { height: v })} />
      {isWall && (!isOpening || isWindow) && (
        <NumField label={isWindow ? 'Bệ cửa sổ' : 'Cách sàn'} unit="mm" value={item.elevation} min={lim.elevation[0]} max={lim.elevation[1]}
      {isWall && (!isOpening || isWindow) && (
        <NumField label={isWindow ? 'Bệ cửa sổ' : 'Cách sàn'} unit="mm" value={item.elevation} min={lim.elevation[0]} max={lim.elevation[1]}
          hint={rangeText(lim.elevation)} onCommit={(v) => resizeItem(item.id, { elevation: v })} />
      )}

      {isOpening ? (
        <Space wrap style={{ margin: '2px 0 6px' }}>
          <Button size={sz} icon={<SwapOutlined />} onClick={() => flipOpening(item.id)}>
            Lật mặt (đổi phía mở)
          </Button>
          {item.swing === 'single' && (
            <Button size={sz} onClick={() => toggleHinge(item.id)}>Đổi bản lề</Button>
          )}
        </Space>
      ) : (
        <>
          <NumField label={item.kind === 'person' ? 'Hướng nhìn' : 'Góc xoay'} unit="°" decimals={1} value={item.rotation} min={0} max={360}
            hint="Kéo ● phía sau trên 2D để xoay tự do. Kích thước không đổi."
            onCommit={(v) => setItemRotation(item.id, v)} />
          <Space wrap style={{ margin: '2px 0 6px' }}>
            <Button size={sz} onClick={() => rotateSelectedBy(-15)}>−15°</Button>
            <Button size={sz} onClick={() => rotateSelectedBy(15)}>+15°</Button>
            {!item.kind && (
              <Button size={sz} icon={<AlignLeftOutlined />} onClick={alignSelectedToWall}>
                Căn theo tường gần nhất
              </Button>
            )}
          </Space>
        </>
      )}
      <ColorSection item={item} mod={mod} />

      {isOpening ? (
        <Space wrap style={{ margin: '2px 0 6px' }}>
          <Button size={sz} icon={<SwapOutlined />} onClick={() => flipOpening(item.id)}>
            Lật mặt (đổi phía mở)
          </Button>
          {item.swing === 'single' && (
            <Button size={sz} onClick={() => toggleHinge(item.id)}>Đổi bản lề</Button>
          )}
        </Space>
      ) : (
        <>
          <NumField label={item.kind === 'person' ? 'Hướng nhìn' : 'Góc xoay'} unit="°" decimals={1} value={item.rotation} min={0} max={360}
            hint="Kéo ● phía sau trên 2D để xoay tự do. Kích thước không đổi."
            onCommit={(v) => setItemRotation(item.id, v)} />
          <Space wrap style={{ margin: '2px 0 6px' }}>
            <Button size={sz} onClick={() => rotateSelectedBy(-15)}>−15°</Button>
            <Button size={sz} onClick={() => rotateSelectedBy(15)}>+15°</Button>
            {!item.kind && (
              <Button size={sz} icon={<AlignLeftOutlined />} onClick={alignSelectedToWall}>
                Căn theo tường gần nhất
              </Button>
            )}
          </Space>
        </>
      )}
      <ColorSection item={item} mod={mod} />
      <Space wrap style={{ marginTop: 6 }}>
        {mod && (
          <Button size={sz} icon={<ReloadOutlined />} onClick={() => resizeItem(item.id, { ...mod.size })}>
            Kích thước mặc định
          </Button>
        )}
        {!isOpening && <Button size={sz} icon={<RotateRightOutlined />} onClick={rotateSelected}>Xoay 90°</Button>}
        {!isOpening && <Button size={sz} icon={<RotateRightOutlined />} onClick={rotateSelected}>Xoay 90°</Button>}
        <Button size={sz} danger icon={<DeleteOutlined />} onClick={removeSelected}>Xóa</Button>
      </Space>
    </section>
  );
}

export function PropertiesPanel({ embedded = false }: { embedded?: boolean }) {
  return (
    <aside className={embedded ? 'panel props embedded' : 'panel props'}>
      <ModuleSection />
      <RoomSection />
      <PartitionsSection />
      <UserTemplatesSection />
    </aside>
  );
}
