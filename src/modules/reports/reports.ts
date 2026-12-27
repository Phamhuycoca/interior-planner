import { reportContext, type Reports } from './context';
import type { DB } from '../records/domain';
import { salesReports } from '../sales/reports';
import { financeReports } from '../finance/reports';
import { deliveryReports } from '../delivery/reports';
import { systemReports } from '../system/reports';
import { productionReports } from '../production/reports';
import { inventoryReports } from '../inventory/reports';
import { hrReports } from '../hr/reports';
import { engineeringReports } from '../engineering/reports';
import { purchasingReports } from '../purchasing/reports';
const reports: Reports = {
  ...salesReports,
  ...financeReports,
  ...deliveryReports,
  ...systemReports,
  ...productionReports,
  ...inventoryReports,
  ...hrReports,
  ...engineeringReports,
  ...purchasingReports,
};
export function report(key: string, db: DB, from = '', to = '9999') {
  return reports[key]?.(reportContext(key, db, from, to)) ?? [];
}
