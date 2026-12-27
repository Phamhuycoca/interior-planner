import { InputNumber, Select, Space } from 'antd';
import { useState } from 'react';
import { by, find, title } from '../records/domain';
import { pack } from './pack';
import { useStyles } from '../../styles/orbit';
import { page } from '../../routers/routes';
import { type Context } from '../records/types';
export function Cutting({ rows }: Context) {
  const { styles } = useStyles();
  const [dims, set] = useState([2440, 1220, 3]),
    [selection, choose] = useState<string[]>([]);
  let sheets: ReturnType<typeof pack> = [],
    error = '';
  try {
    sheets = pack(
      rows.filter((r) => !selection.length || selection.includes(r.id)),
      dims[0],
      dims[1],
      dims[2],
    );
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <>
      <Space wrap>
        {['Dài mm', 'Rộng mm', 'Mạch cưa mm'].map((x, i) => (
          <label key={x}>
            {x}{' '}
            <InputNumber
              min={i === 2 ? 0 : 1}
              value={dims[i]}
              onChange={(v) => set(dims.map((a, j) => (i === j ? v || 0 : a)))}
            />
          </label>
        ))}
      </Space>
      <Select
        mode="multiple"
        placeholder="Tất cả chi tiết"
        className={styles.full}
        value={selection}
        onChange={choose}
        options={by(rows, 'cut').map((r) => ({ label: r[title], value: r.id }))}
      />
      <p>Giữ hướng chi tiết. Kiểm tra vân và kích thước trước khi cắt. {error}</p>
      {!sheets.length && !error && <a href={page('cut').path}>Nhập danh sách cắt</a>}
      {sheets.map((s, i) => (
        <section className={styles.box} key={i}>
          <h3>
            Tấm {i + 1} · {find(rows, s.material)?.[title]} · {s.depth} mm ·{' '}
            {((100 * s.area) / dims[0] / dims[1]).toFixed(1)}% · Chỉ cạnh {s.edge / 1000} m
          </h3>
          <svg
            width="100%"
            viewBox={'0 0 ' + dims[0] + ' ' + dims[1]}
            style={{ background: '#f2eee4', maxHeight: 480 }}
          >
            {s.parts.map((p, j) => (
              <g key={j}>
                <rect
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={p.h}
                  fill="#a8d8cb"
                  stroke="#145f59"
                  strokeWidth={2}
                />
                <text
                  x={p.x + 4}
                  y={p.y + p.h / 2}
                  fontSize={Math.min(34, p.h / 2, p.w / (p.label.length + 10))}
                >
                  {p.label} {p.w}×{p.h}
                </text>
              </g>
            ))}
          </svg>
        </section>
      ))}
    </>
  );
}
