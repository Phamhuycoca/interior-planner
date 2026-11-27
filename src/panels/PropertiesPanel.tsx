import { Button, Card, Select, Space, Typography } from 'antd';
import { DeleteOutlined, ReloadOutlined, RotateRightOutlined } from '@ant-design/icons';
import { useCatalog } from '../catalog/useCatalog';
import { applyRoomLayout, removeSelected, resizeItem, rotateSelected } from '../scene/actions';
import { itemLimits } from '../scene/limits';
import { buildRoomPoints, layoutLimits, ROOM_TEMPLATES } from '../scene/roomTemplates';
import { useScene } from '../scene/store';
import type { RoomLayout } from '../scene/types';
import { NumField } from '../ui/NumField';
import { useControlSize } from '../ui/useMedia';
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

function RoomSection() {
  const room = useScene((s) => s.scene.room);
  const layout = room.layout;
  const apply = (patch: Partial<RoomLayout>) => layout && applyRoomLayout({ ...layout, ...patch } as RoomLayout);
  const lim = layout ? layoutLimits(layout) : null;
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
            title={undefined}
            styles={{ body: { padding: 6, textAlign: 'center' } }}
            onClick={() => applyRoomLayout(t.layout, t.height)}
            onKeyDown={(e) => e.key === 'Enter' && applyRoomLayout(t.layout, t.height)}
          >
            <PolyThumb points={buildRoomPoints(t.layout)} />
            <div><Text style={{ fontSize: 12 }}>{t.name}</Text></div>
          </Card>
        ))}
      </div>

      <Title level={5} style={{ marginTop: 16 }}>Kích thước phòng</Title>
      {!layout || !lim ? (
        <Text type="secondary">Phòng tùy chỉnh. Chọn một mẫu ở trên để chỉnh bằng số.</Text>
      ) : (
        <>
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
        </>
      )}
      <NumField label="Cao trần" unit="m" decimals={2} value={m(room.height)} min={2} max={5}
        onCommit={(v) => (layout ? applyRoomLayout(layout, mm(v)) : undefined)} />
    </section>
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

  return (
    <section>
      <Title level={5}>Module đã chọn</Title>
      <Text strong style={{ display: 'block', marginBottom: 8 }}>{mod?.name ?? item.moduleId}</Text>
      <NumField label="Dài" unit="mm" value={item.width} min={lim.width[0]} max={lim.width[1]}
        hint={`Chiều mặt trước · ${rangeText(lim.width)}`} onCommit={(v) => resizeItem(item.id, { width: v })} />
      <NumField label="Rộng" unit="mm" value={item.depth} min={lim.depth[0]} max={lim.depth[1]}
        hint={`Độ sâu · ${rangeText(lim.depth)}`} onCommit={(v) => resizeItem(item.id, { depth: v })} />
      <NumField label="Cao" unit="mm" value={item.height} min={lim.height[0]} max={lim.height[1]}
        hint={rangeText(lim.height)} onCommit={(v) => resizeItem(item.id, { height: v })} />
      {isWall && (
        <NumField label="Cách sàn" unit="mm" value={item.elevation} min={lim.elevation[0]} max={lim.elevation[1]}
          hint={rangeText(lim.elevation)} onCommit={(v) => resizeItem(item.id, { elevation: v })} />
      )}
      <Space wrap style={{ marginTop: 6 }}>
        {mod && (
          <Button size={sz} icon={<ReloadOutlined />} onClick={() => resizeItem(item.id, { ...mod.size })}>
            Kích thước mặc định
          </Button>
        )}
        <Button size={sz} icon={<RotateRightOutlined />} onClick={rotateSelected}>Xoay</Button>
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
      <UserTemplatesSection />
    </aside>
  );
}
