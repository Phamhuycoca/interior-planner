import { type DB, type Row, by, find, sum, title, status, date, order, amount } from '../records/domain';
export const closed = (r: Row) =>
  [
    'Đã hủy',
    'Hoàn tất',
    'Đã ký',
    'Thanh lý',
    'Đã duyệt',
    'Từ chối',
    'Đã giao',
    'Đã nhận',
    'Đã trả',
    'Đạt',
    'Đã mua',
    'Ngừng liên hệ',
  ].includes(r[status]);
export function reportContext(k: string, db: DB, a = '', b = '9999') {
  const period = (r: Row) => (!a && b === '9999') || !r[date] || (r[date] >= a && r[date] <= b);
  const of = (key: string) => by(db, key).filter(period);
  const name = (id: string) => find(db, id)?.[title] || '—';
  const group = (items: DB, f: (r: Row) => string, fn: (key: string, rows: DB) => Record<string, any>) =>
    [...new Set(items.map(f))].map((x) =>
      fn(
        x,
        items.filter((r) => f(r) === x),
      ),
    );
  const active = (r: Row) => r[status] !== 'Đã hủy';
  const orders = of('order').filter(active);
  const cash = (rows: DB) => sum(rows, (r) => r[amount]);

  return { k, db, a, b, period, of, name, group, active, orders, cash };
}
export type ReportContext = ReturnType<typeof reportContext>;
export type Reports = Record<string, (ctx: ReportContext) => Record<string, any>[]>;
