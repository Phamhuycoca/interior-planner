import { by, sum, title, due, job } from '../records/domain';
import { overdue } from '../../shared/dates';
import { closed, type Reports, type ReportContext } from '../reports/context';
function production({ db, of, active }: ReportContext) {
  return by(db, 'job').map((j) => {
    const tasks = of('task').filter((t) => t[job] === j.id && active(t));
    return {
      Lệnh: j[title],
      'Số việc': tasks.length,
      'Hoàn tất': tasks.filter(closed).length,
      'Tiến độ (%)': sum(tasks, (t) => (closed(t) ? 100 : t['Tiến độ (%)'])) / (tasks.length || 1),
      'Sản lượng': sum(tasks, (t) => t['Sản lượng']),
      'Lỗi công việc': sum(tasks, (t) => t['Số lỗi']),
      'Lỗi QC': sum(
        of('qc').filter((q) => q[job] === j.id),
        (q) => q['Số lỗi'],
      ),
    };
  });
}
function equipment({ db, of, active }: ReportContext) {
  return by(db, 'machine').map((m) => {
    const repairs = of('repair').filter((x) => x['Thiết bị'] === m.id && active(x));
    return {
      Máy: m[title],
      'Số lần': repairs.length,
      'Chi phí': sum(repairs, (x) => x['Chi phí']),
      'Lịch tiếp theo':
        [m[due], ...repairs.map((r) => r[due])].filter((x) => x && !overdue(x)).sort()[0] || '—',
    };
  });
}
export const productionReports = { production: production, equipment: equipment } satisfies Reports;
