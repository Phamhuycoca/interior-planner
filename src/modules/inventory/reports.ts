import { by, sum, stock, title, qty, price, date, mat, wh } from '../records/domain';
import { type Reports, type ReportContext } from '../reports/context';
function stockReport({ k, db, a, b, period }: ReportContext) {
  return by(db, 'warehouse').flatMap((w) =>
    by(db, 'material').map((m) => {
      const current = stock(db, w.id, m.id),
        start = stock(
          db.filter((x) => x[date] < a),
          w.id,
          m.id,
        ).actual;
      const list = db.filter((r) => r[mat] === m.id && period(r));
      const received = sum(list, (r) =>
        (r.kind === 'in' && r[wh] === w.id) || (r.kind === 'transfer' && r['Kho nhận'] === w.id) ? r[qty] : 0,
      );
      const shipped = sum(list, (r) =>
        r[wh] === w.id && ['transfer', 'return', 'out'].includes(r.kind) ? r[qty] : 0,
      );
      const base = { Kho: w[title], 'Vật tư': m[title], 'Đơn vị': m['Đơn vị'] };
      return k === 'inventory'
        ? {
            ...base,
            'Tồn thực': current.actual,
            'Đã giữ': current.held,
            'Khả dụng': current.available,
            'Giá trị': current.actual * m[price],
            'Cảnh báo': current.available < m['Tồn tối thiểu'] ? 'Dưới định mức' : '',
          }
        : {
            ...base,
            'Đầu kỳ': start,
            Nhập: received,
            Xuất: shipped,
            'Cuối kỳ': start + received - shipped,
          };
    }),
  );
}
export const inventoryReports = { inventory: stockReport, movements: stockReport } satisfies Reports;
