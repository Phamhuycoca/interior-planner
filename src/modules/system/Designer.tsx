import { Button, Checkbox, Flex, Input, Space } from 'antd';
import { useState } from 'react';
import { dashboardCards } from '../records/domain';
import { useStyles } from '../../styles/orbit';
import { page } from '../../routers/routes';
import { Dashboard } from '../dashboard/Dashboard';
import { type Context } from '../records/types';
export function Designer(c: Context) {
  const [settings, set] = useState({
    brand: 'Orbit',
    hidden: [],
    compact: false,
    cards: dashboardCards,
    ...c.layout,
  });
  const cards: string[] = settings.cards;
  function move(index: number, delta: number) {
    const next = cards.slice();
    next.splice(index + delta, 0, ...next.splice(index, 1));
    set({ ...settings, cards: next });
  }
  const { styles } = useStyles();
  return (
    <>
      <div className={styles.box}>
        <Space wrap>
          <Input value={settings.brand} onChange={(e) => set({ ...settings, brand: e.target.value })} />
          <Checkbox
            checked={settings.compact}
            onChange={(e) => set({ ...settings, compact: e.target.checked })}
          >
            Bảng thu gọn
          </Checkbox>
        </Space>
        <h3>Thẻ trên tổng quan</h3>
        {cards.map((x, i) => (
          <Flex key={x} justify="space-between" align="center">
            <Checkbox
              key={x}
              checked={!settings.hidden.includes(x)}
              onChange={(e) =>
                set({
                  ...settings,
                  hidden: e.target.checked
                    ? settings.hidden.filter((y: string) => y !== x)
                    : [...settings.hidden, x],
                })
              }
            >
              {page(x).label}
            </Checkbox>
            <Space>
              <Button disabled={i === 0} onClick={() => move(i, -1)} aria-label={'Đưa lên ' + page(x).label}>
                ↑
              </Button>
              <Button
                disabled={i === cards.length - 1}
                onClick={() => move(i, 1)}
                aria-label={'Đưa xuống ' + page(x).label}
              >
                ↓
              </Button>
            </Space>
          </Flex>
        ))}
        <p>
          <Button type="primary" onClick={() => c.act({ op: 'layout', layout: settings })}>
            Lưu bố cục
          </Button>
        </p>
      </div>
      <h2>{settings.brand} · Xem trước</h2>
      <Dashboard {...c} layout={settings} />
    </>
  );
}
