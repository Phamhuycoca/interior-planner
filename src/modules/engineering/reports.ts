import { by, sum, stock, title, qty, mat, product, job } from '../records/domain';
import { closed, type Reports, type ReportContext } from '../reports/context';
function needs({ db }: ReportContext) {
  return by(db, 'material').map((m) => {
    const need = sum(
      by(db, 'bom').filter((r) => r[mat] === m.id),
      (r) =>
        r[qty] *
        (1 + (r['Hao hụt (%)'] || 0) / 100) *
        sum(
          by(db, 'job').filter((j) => !closed(j) && j[product] === r[product]),
          (j) => j[qty],
        ),
    );
    const have = sum(by(db, 'warehouse'), (w) => stock(db, w.id, m.id).available);
    return { 'Vật tư': m[title], 'Nhu cầu': need, 'Khả dụng': have, Thiếu: Math.max(0, need - have) };
  });
}
export const engineeringReports = { needs: needs } satisfies Reports;
