import { sum, price, date, mat, purchase } from '../records/domain';
import { type Reports, type ReportContext } from '../reports/context';
function suppliers({ of, name, group, active }: ReportContext) {
  return group(
    of('purchase').filter(active),
    (r) => r[mat] + ':' + r['Nhà cung cấp'],
    (_, rows) => ({
      'Vật tư': name(rows[0][mat]),
      'Nhà cung cấp': name(rows[0]['Nhà cung cấp']),
      'Giá thấp nhất': Math.min(...rows.map((r) => r[price])),
      'Giá mới nhất': [...rows].sort((x, y) => y[date].localeCompare(x[date]))[0][price],
      'Trung bình': sum(rows, (r) => r[price]) / rows.length,
    }),
  );
}
export const purchasingReports = { suppliers: suppliers } satisfies Reports;
