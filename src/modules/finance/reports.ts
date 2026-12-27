import {
  by,
  find,
  sum,
  total,
  title,
  qty,
  price,
  date,
  due,
  project,
  order,
  purchase,
  customer,
  fund,
} from '../records/domain';
import { overdue } from '../../shared/dates';
import { type Reports, type ReportContext } from '../reports/context';
function ledger({ of, group, cash }: ReportContext) {
  return group(
    [...of('income'), ...of('expense')],
    (r) => r[fund],
    (x, rs) => {
      const i = cash(by(rs, 'income')),
        e = cash(by(rs, 'expense'));
      return { Quỹ: x, Thu: i, Chi: e, 'Chênh lệch': i - e };
    },
  );
}
function debts({ db, b, of, name, active, orders, cash }: ReportContext) {
  return [...orders, ...of('purchase').filter(active)].map((r) => {
    const sale = r.kind === 'order',
      value = sale ? total(r) : r[qty] * r[price],
      paid = cash(
        by(db, sale ? 'income' : 'expense').filter(
          (x) => x[sale ? order : purchase] === r.id && x[date] <= b,
        ),
      ),
      returned = sale
        ? 0
        : sum(
            by(db, 'return').filter((x) => x[purchase] === r.id && x[date] <= b),
            (x) => x[price] * x[qty],
          ),
      left = value - paid - returned;
    return {
      Loại: sale ? 'Phải thu' : 'Phải trả',
      Đơn: r[title],
      'Đối tác': name(r[sale ? customer : 'Nhà cung cấp']),
      'Giá trị': value,
      'Thanh toán': paid,
      'Trả hàng': returned,
      'Còn lại': left,
      Hạn: r[due],
      'Cảnh báo': left > 0 && overdue(r[due]) ? 'Quá hạn' : '',
    };
  });
}
function profit({ db, of, orders, cash }: ReportContext) {
  return by(db, 'project').map((p) => {
    const value = sum(
        orders.filter((r) => r[project] === p.id),
        total,
      ),
      spent = cash(of('expense').filter((x) => x[project] === p.id));
    return {
      'Công trình': p[title],
      'Giá trị đơn': value,
      'Đã thu': cash(of('income').filter((x) => find(db, x[order])?.[project] === p.id)),
      'Đã chi': spent,
      'Lãi dự kiến': value - spent,
    };
  });
}
export const financeReports = { ledger: ledger, debts: debts, profit: profit } satisfies Reports;
