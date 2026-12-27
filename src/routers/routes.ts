import auth from '../modules/auth/pages.js';
import dashboard from '../modules/dashboard/pages.js';
import sales from '../modules/sales/pages.js';
import products from '../modules/products/pages.js';
import engineering from '../modules/engineering/pages.js';
import production from '../modules/production/pages.js';
import inventory from '../modules/inventory/pages.js';
import purchasing from '../modules/purchasing/pages.js';
import delivery from '../modules/delivery/pages.js';
import finance from '../modules/finance/pages.js';
import hr from '../modules/hr/pages.js';
import system from '../modules/system/pages.js';
import { roles } from './roles.js';
import type { Screen } from './types.js';
const definitions: Screen[] = [
  ...auth,
  ...dashboard,
  ...sales,
  ...products,
  ...engineering,
  ...production,
  ...inventory,
  ...purchasing,
  ...delivery,
  ...finance,
  ...hr,
  ...system,
];

export const pages = definitions.map(({ optional, ...p }) => ({
  ...p,
  fields: [...p.required, ...optional],
}));
const keys = new Map(pages.map((p) => [p.key, p]));
const paths = new Map(pages.map((p) => [p.path, p]));
export function page(key: string) {
  const route = keys.get(key);
  if (!route) throw Error('Unknown route: ' + key);
  return route;
}
export function allowed(role: string, key: string): boolean {
  const route = keys.get(key);
  return (
    !!route &&
    Object.prototype.hasOwnProperty.call(roles, role) &&
    (route.group === page('admin').group || roles[role].includes(route.group))
  );
}
export function resolveRoute(path: string, role?: string) {
  if (!role || !allowed(role, 'admin')) return page('login');
  const route = paths.get(path.split(/[?#]/)[0].replace(/\/+$/, ''));
  return route && route.key !== 'login' && allowed(role, route.key) ? route : page('admin');
}
export function routesFor(role: string) {
  return pages.filter((p) => p.key !== 'login' && allowed(role, p.key));
}
