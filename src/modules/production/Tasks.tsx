import { Button, Flex, Progress } from 'antd';
import { find, title, date, due, status, today, type DB, type Row } from '../records/domain';
import { useStyles } from '../../styles/orbit';
import { displayDate } from '../../shared/dates';
import { page } from '../../routers/routes';
import { type Context } from '../records/types';
export function Tasks({ items, mode, edit, act }: Context & { items: DB; mode: string }) {
  const { styles } = useStyles();
  const open = (r: Row) => edit({ kind: r.kind, id: r.id, data: r });
  if (mode === 'Kanban')
    return (
      <Flex gap={12} style={{ overflow: 'auto' }}>
        {page('task').states.map((s) => (
          <div
            key={s}
            className={styles.column}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const r = find(items, e.dataTransfer.getData('text/plain'));
              if (r) act({ op: 'save', kind: r.kind, id: r.id, data: { ...r, [status]: s } });
            }}
          >
            <b>{s}</b>
            {items
              .filter((r) => r[status] === s)
              .map((r) => (
                <button
                  key={r.id}
                  className={styles.task}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', r.id)}
                  onClick={() => open(r)}
                >
                  {r[title]}
                  <Progress percent={s === 'Hoàn tất' ? 100 : r['Tiến độ (%)'] || 0} />
                </button>
              ))}
          </div>
        ))}
      </Flex>
    );
  const day = (s: string) => Date.parse((s || today()).slice(0, 10)) / 86400000;
  const start = Math.min(...items.map((r) => day(r[date] || r[due])), day(today())),
    end = Math.max(...items.map((r) => day(r[due] || r[date])), day(today()));
  return (
    <div className={styles.box}>
      {items.map((r) => {
        const a = day(r[date] || r[due]),
          b = day(r[due] || r[date]);
        return (
          <div key={r.id}>
            <Button type="link" onClick={() => open(r)}>
              {r[title]} · {displayDate(r[date])} → {displayDate(r[due])}
            </Button>
            <div
              style={{
                marginLeft: (100 * (a - start)) / (end - start + 1) + '%',
                width: (100 * (b - a + 1)) / (end - start + 1) + '%',
              }}
            >
              <Progress
                showInfo={false}
                strokeColor="#087969"
                railColor="#9bceca"
                percent={r[status] === 'Hoàn tất' ? 100 : r['Tiến độ (%)'] || 0}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
