import { sum, total, status, date, customer } from '../records/domain';
import { closed, type Reports, type ReportContext } from '../reports/context';
function sales({ group, orders }: ReportContext) {
  return group(
    orders,
    (r) => r[date].slice(0, 7),
    (month, all) => ({
      Tháng: month,
      'Số đơn': all.length,
      'Giá trị': sum(all, total),
      'Hoàn tất': sum(all.filter(closed), total),
    }),
  );
}
function conversion({ of, name, group }: ReportContext) {
  return group(
    of('quote'),
    (r) => r[customer],
    (x, all) => {
      const won = all.filter((r) => r[status] === 'Đã duyệt').length;
      return {
        'Khách hàng': name(x),
        'Báo giá': all.length,
        'Đã duyệt': won,
        'Tỷ lệ': ((100 * won) / all.length).toFixed(1) + '%',
      };
    },
  );
}
export const salesReports = { sales: sales, conversion: conversion } satisfies Reports;
