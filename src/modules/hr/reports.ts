import { by, sum, payroll, salary, title, staff } from '../records/domain';
import { type Reports, type ReportContext } from '../reports/context';
function staff_report({ db, a, b, of }: ReportContext) {
  return by(db, 'staff').map((r) => ({
    'Nhân viên': r[title],
    ...payroll(db, r.id, a, b),
    'Lương theo bảng': sum(
      of('pay').filter((x) => x[staff] === r.id),
      (x) => salary(db, x),
    ),
  }));
}
export const hrReports = { 'staff-report': staff_report } satisfies Reports;
