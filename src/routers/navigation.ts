import { page, resolveRoute } from './routes';
export function go(key: string) {
  const [k, q] = key.split('?');
  location.assign(page(k).path + (q ? '?' + q : ''));
}
export function syncRoute(role?: string) {
  const route = resolveRoute(location.pathname, role);
  if (route.path !== location.pathname)
    history.replaceState(
      null,
      '',
      route.path + (route.path === location.pathname.replace(/\/$/, '') ? location.search : ''),
    );
  return route;
}
