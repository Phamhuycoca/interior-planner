import { Button, Progress, Tag } from 'antd';
import { by, dashboardCards, title, due, status, mat, wh, total } from '../records/domain';
import { displayDate, overdue } from '../../shared/dates';
import { report } from '../reports/reports';
import { closed } from '../reports/context';
import { useStyles } from '../../styles/orbit';
import { allowed, page } from '../../routers/routes';
import { Grid } from '../../components/Grid';
import { type Context } from '../records/types';
export function Dashboard(c: Context) {
  const { styles } = useStyles();
  const { rows, role, go, layout } = c;
  const pending = rows.filter((r) => r[due] && !closed(r)).sort((a, b) => a[due].localeCompare(b[due]));
  const alerts = report('inventory', rows).filter((r: any) => r['Cảnh báo']);
  const cards: string[] = layout.cards ?? dashboardCards;
  const metrics = cards.filter((x) => allowed(role, x) && !layout.hidden?.includes(x));
  return (
    <>
      {allowed(role, 'planner') && (
        <div className={styles.hero}>
          <div>
            <b>Thiết kế không gian</b>
            <div>Vẽ mặt bằng, bố trí nội thất và xem phối cảnh 3D.</div>
          </div>
          <Button onClick={() => go('planner')}>Mở trình 2D / 3D ↗</Button>
        </div>
      )}
      <div className={styles.line}>
        {metrics.map((x) => (
          <a key={x} className={styles.box} href={page(x).path}>
            {page(x).label}
            <b className={styles.metric}>{by(rows, x).length}</b>
            {by(rows, x).filter((r) => !closed(r)).length} đang mở
          </a>
        ))}
      </div>
      <div className={styles.grid}>
        <section className={styles.box}>
          <h3>Lịch đến hạn</h3>
          <Grid
            compact
            data={pending.map((r) => ({
              Ngày: <Tag color={overdue(r[due]) ? 'red' : 'cyan'}>{displayDate(r[due])}</Tag>,
              'Công việc': <a href={page(r.kind).path}>{r[title]}</a>,
              'Phân hệ': page(r.kind).label,
            }))}
          />
        </section>
        {allowed(role, 'inventory') && (
          <section className={styles.box}>
            <h3>Cảnh báo tồn kho</h3>
            <Grid
              compact
              data={alerts.map((r: any) => ({ Kho: r[wh], 'Vật tư': r[mat], 'Khả dụng': r['Khả dụng'] }))}
            />
          </section>
        )}
        {allowed(role, 'order') && (
          <section className={styles.box}>
            <h3>Đơn hàng gần đây</h3>
            <Grid
              compact
              data={by(rows, 'order')
                .slice(-6)
                .reverse()
                .map((r) => ({ 'Đơn hàng': r[title], 'Trạng thái': r[status], 'Giá trị': total(r) }))}
            />
          </section>
        )}
        {allowed(role, 'task') && (
          <section className={styles.box}>
            <h3>Tiến độ công việc</h3>
            {by(rows, 'task')
              .filter((r) => !closed(r))
              .slice(-8)
              .map((r) => (
                <div key={r.id}>
                  {r[title]}
                  <Progress percent={r['Tiến độ (%)'] || 0} />
                </div>
              ))}
          </section>
        )}
      </div>
    </>
  );
}
