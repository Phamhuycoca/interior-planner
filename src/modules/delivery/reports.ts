import { sum, order } from '../records/domain';
import { closed, type Reports, type ReportContext } from '../reports/context';
function warranty_report({ of, name, group }: ReportContext) {
  return group(
    of('warranty'),
    (r) => r[order],
    (x, rs) => ({
      'Đơn hàng': name(x),
      'Yêu cầu': rs.length,
      'Chưa xong': rs.filter((r) => !closed(r)).length,
      'Chi phí': sum(rs, (r) => r['Chi phí']),
    }),
  );
}
export const deliveryReports = { 'warranty-report': warranty_report } satisfies Reports;
