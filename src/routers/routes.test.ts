import { describe, it, expect } from 'vitest';
import workbook from '../test/fixtures/workbook.json';
import { roles } from './roles';
import { allowed, pages, resolveRoute, routesFor } from './routes';

describe('Orbit routing', () => {
  it('preserves workbook paths, required fields, transitions and roles', () => {
    expect(roles).toEqual(workbook.roles);
    expect(pages).toHaveLength(workbook.rows.length);
    for (const [group, label, hint, states, required, next, path] of workbook.rows) {
      const route = pages.find((r) => r.path === path)!;
      expect(route).toMatchObject({ group, label, hint });
      expect(route.states.join(' → ')).toBe(states);
      expect(route.required.join(', ')).toBe(required);
      expect(route.next.join(', ')).toBe(next);
    }
  });
  for (const [role, groups] of Object.entries(workbook.roles)) {
    it('uses the same permissions in the menu, URLs and API for ' + role, () => {
      const keys = routesFor(role).map((p) => p.key);
      for (const p of pages) {
        const access = p.group === 'Chung' || groups.includes(p.group);
        expect(allowed(role, p.key)).toBe(access);
        expect(keys.includes(p.key)).toBe(access && p.key !== 'login');
        expect(resolveRoute(p.path + '/?project=abc', role).key).toBe(
          access && p.key !== 'login' ? p.key : 'admin',
        );
      }
    });
  }
  it('guards unknown routes, anonymous users and invalid roles', () => {
    expect(resolveRoute('/admin/engineering/planner').key).toBe('login');
    expect(resolveRoute('/admin', 'unknown').key).toBe('login');
    expect(allowed('unknown', 'admin')).toBe(false);
    expect(allowed('Quản trị', 'missing')).toBe(false);
    expect(resolveRoute('/missing', 'Thủ kho').key).toBe('admin');
  });
});
