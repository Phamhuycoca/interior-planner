import { useUiStyles } from '../../../styles/antd';
import { Button, ColorPicker, Segmented, Typography } from 'antd';
import { SWATCHES } from '../scene/paint/palette';
import { useUi } from '../ui/store';

const { Text } = Typography;

/** Bảng tô màu nổi trên khung 3D: chọn màu hoặc cục tẩy rồi bấm vào từng phần của nội thất, sàn, tường, vách. */
export function PaintPalette() {
  const { styles: uiStyles } = useUiStyles();
  const paintColor = useUi((s) => s.paintColor);
  const tool = useUi((s) => s.paintTool);
  const setPaintColor = useUi((s) => s.setPaintColor);
  const setPaintTool = useUi((s) => s.setPaintTool);
  const setPaintMode = useUi((s) => s.setPaintMode);

  return (
    <div className="paint-palette" role="group" aria-label="Bảng tô màu">
      <div className="paint-head">
        <Text strong>Tô màu</Text>
        <Button size="small" type="primary" onClick={() => setPaintMode(false)}>Xong</Button>
      </div>
      <Segmented
        size="small"
        block
        value={tool}
        onChange={(v) => setPaintTool(v as 'brush' | 'eraser')}
        options={[{ label: 'Cọ', value: 'brush' }, { label: 'Tẩy', value: 'eraser' }]}
      />
      <div className="swatches" role="group" aria-label="Màu cọ">
        {SWATCHES.map((sw) => (
          <button
            key={sw.hex}
            type="button"
            className={tool === 'brush' && paintColor === sw.hex ? 'swatch active' : 'swatch'}
            style={{ background: sw.hex }}
            title={sw.name}
            aria-label={`Cọ ${sw.name}`}
            aria-pressed={tool === 'brush' && paintColor === sw.hex}
            onClick={() => setPaintColor(sw.hex)}
          />
        ))}
      </div>
      <div className="paint-custom">
        <ColorPicker size="small" disabledAlpha showText value={paintColor} onChangeComplete={(c) => setPaintColor(c.toHexString())} />
      </div>
      <Text type="secondary" className={uiStyles.caption}>
        {tool === 'brush'
          ? 'Bấm vào một phần của nội thất, sàn, tường hoặc vách trong 3D để tô.'
          : 'Bấm vào phần đã tô để xóa màu, trở về màu chung.'}
      </Text>
    </div>
  );
}
