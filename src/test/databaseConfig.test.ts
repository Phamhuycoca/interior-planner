import { expect, it } from 'vitest';
import { databaseConfig } from '../../server/databaseConfig';

const turso = { VERCEL: '1', TURSO_DATABASE_URL: ' "libsql://example.turso.io" ', TURSO_AUTH_TOKEN: ' test ' };

it('accepts Turso variables and copied dotenv quotes', () => {
  expect(databaseConfig(turso)).toEqual({ url: 'libsql://example.turso.io', authToken: 'test' });
});
it('uses the original Orbit pair without mixing credentials between providers', () => {
  const both = { ...turso, ORBIT_DB_URL: 'https://example.org' };
  expect(() => databaseConfig(both)).toThrow('ORBIT_DB_TOKEN');
  expect(databaseConfig({ ...both, ORBIT_DB_TOKEN: 'orbit' }).authToken).toBe('orbit');
});
it('allows local SQLite but requires remote credentials on Vercel', () => {
  expect(databaseConfig({}).url).toBeUndefined();
  expect(() => databaseConfig({ VERCEL: '1' })).toThrow('TURSO_DATABASE_URL');
  expect(() => databaseConfig({ ...turso, TURSO_DATABASE_URL: 'file:db' })).toThrow('TURSO_DATABASE_URL');
  expect(() => databaseConfig({ ...turso, TURSO_AUTH_TOKEN: '' })).toThrow('TURSO_AUTH_TOKEN');
});
