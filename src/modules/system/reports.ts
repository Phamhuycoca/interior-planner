import { roles } from '../../routers/roles.js';
import { type Reports, type ReportContext } from '../reports/context';
function permissions({}: ReportContext) {
  return Object.entries(roles).map(([role, mods]) => ({ 'Vai trò': role, 'Phân hệ': mods.join(', ') }));
}
export const systemReports = { permissions: permissions } satisfies Reports;
