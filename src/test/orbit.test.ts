import { roles } from '../routers/roles.js';
import { pages, allowed } from '../routers/routes.js';
import { describe, it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { unlink } from 'node:fs/promises';
import {
  by,
  title,
  status,
  qty,
  price,
  mat,
  wh,
  stock,
  lines,
  total,
  payroll,
  staff,
  date,
  amount,
  order,
  validateLedger,
  validate,
  numeric,
  refs,
  follow,
  type Row,
  type DB,
} from '../modules/records/domain';
import { report } from '../modules/reports/reports';
import { pack } from '../modules/engineering/pack';
describe('Orbit', () => {
  it('validates the required fields of every editable screen and resolves downstream references', () => {
    const db: DB = [];
    for (const p of pages.filter((p) => p.required.length && !['login', 'log'].includes(p.key))) {
      const row: Row = { kind: p.key, id: p.key };
      for (const f of p.required)
        row[f] =
          refs[f] ||
          (numeric(f)
            ? 1
            : f === status
              ? p.states[0]
              : f === date || f === 'Hạn / lịch hẹn'
                ? '2026-12-02'
                : f === 'Vai trò'
                  ? 'Kỹ thuật'
                  : f === lines
                    ? [{ 'Sản phẩm': 'product', 'Đơn vị': 'cái', [price]: 20, [qty]: 2 }]
                    : p.label);
      if (p.key === 'transfer') row['Kho nhận'] = 'other';
      db.push(row);
    }
    db.push({ id: 'other', kind: 'warehouse', [title]: 'Kho phụ' });
    for (const r of db) {
      validate(db, r);
      const p = pages.find((x) => x.key === r.kind)!;
      for (const f of p.required)
        expect(() => validate(db, { ...r, [f]: undefined }), p.key + ' ' + f).toThrow();
      for (const label of p.next) {
        const dest = pages.find((x) => x.label === label)!;
        const next = follow(r, dest.key);
        for (const field of dest.fields.filter((x) => refs[x] === r.kind)) expect(next[field]).toBe(r.id);
        if (dest.fields.includes(lines) && r[lines]) expect(next[lines]).toEqual(r[lines]);
      }
    }
    for (const p of pages.filter(
      (x) => !x.required.length && !['admin', 'planner', 'layout', 'interface-designer'].includes(x.key),
    )) {
      expect(report(p.key, db).length, p.key).toBeGreaterThan(0);
    }
  });
  it('maps the workbook and links', () => {
    expect(new Set(pages.map((p) => p.path)).size).toBe(65);
    expect(new Set(pages.map((p) => p.key)).size).toBe(65);
    expect(Object.keys(roles)).toHaveLength(6);
    for (const p of pages) {
      expect(allowed('Quản trị', p.key)).toBe(true);
      for (const next of p.next) expect(pages.some((x) => x.label === next)).toBe(true);
    }
    expect(allowed('Thủ kho', 'planner')).toBe(false);
  });
  it('applies dimensions, discount, fee, VAT and receipts', () => {
    const r = {
      id: 'o',
      kind: 'order',
      [date]: '2026-12-01',
      [lines]: [{ [qty]: 2, [price]: 100, 'Đơn vị': 'm²', 'Dài (mm)': 2000, 'Rộng (mm)': 1000 }],
      'Chiết khấu (%)': 10,
      'Phụ phí': 40,
      'VAT (%)': 10,
    };
    expect(total(r)).toBe(440);
    expect(
      report('debts', [r, { id: 'a', kind: 'income', [order]: 'o', [amount]: 100, [date]: '2026-12-01' }])[0],
    ).toMatchObject({ 'Còn lại': 340 });
  });
  it('preserves total stock and prevents double allocation', () => {
    const db: DB = [
      { kind: 'in', id: '1', [mat]: 'm', [wh]: 'a', [qty]: 9 },
      { kind: 'transfer', id: '2', [mat]: 'm', [wh]: 'a', [qty]: 4, 'Kho nhận': 'b' },
      { kind: 'reserve', id: '3', [mat]: 'm', [wh]: 'a', [qty]: 4, [status]: 'Đã giữ' },
    ];
    expect(stock(db, 'a', 'm').available).toBe(1);
    expect(stock(db, 'b', 'm').actual).toBe(4);
    expect(() =>
      validateLedger([...db, { kind: 'out', id: '4', [mat]: 'm', [wh]: 'a', [qty]: 2 }]),
    ).toThrow();
  });
  it('calculates payroll within period', () => {
    const base = { [date]: '2026-01-01', [staff]: 's' };
    expect(
      payroll(
        [
          { id: 's', kind: 'staff', 'Đơn giá ngày công': 100, 'Đơn giá tăng ca': 20 },
          { id: 't', kind: 'time', ...base, 'Số công': 2, 'Giờ tăng ca': 3 },
          { id: 'a', kind: 'advance', ...base, [amount]: 30 },
          { id: 'p', kind: 'piece', ...base, [qty]: 3, [price]: 10 },
        ],
        's',
        '2026-01-01',
        '2026-01-31',
      )['Lương'],
    ).toBe(260);
  });
  it('accounts for kerf and banding', () => {
    const db = [
      {
        kind: 'cut',
        id: '1',
        'Dài (mm)': 500,
        'Rộng (mm)': 200,
        'Dày (mm)': 18,
        'Chỉ cạnh': '2D1R',
        [qty]: 2,
      },
    ];
    expect(pack(db, 1000, 200, 0)[0].edge).toBe(2400);
    expect(pack(db, 1000, 200, 3)).toHaveLength(2);
  });
  it('checks session, role, reservations and backup using temporary SQLite', async () => {
    const path = join(tmpdir(), randomUUID() + '.sqlite');
    vi.stubEnv('ORBIT_DB_URL', 'file:' + path.split('\\').join('/'));
    vi.stubEnv('ORBIT_SETUP_KEY', 'test-only');
    const { default: handler } = await import('../../api/orbit');
    const server = createServer(handler).listen(0, '127.0.0.1');
    await once(server, 'listening');
    let cookie = '',
      rev = 0;
    const call = async (op: string, args = {}) => {
      const addr = server.address() as { port: number };
      const res = await fetch('http://127.0.0.1:' + addr.port, {
        method: 'POST',
        headers: { cookie, 'x-orbit': '1', 'content-type': 'application/json' },
        body: JSON.stringify({ op, rev, ...args }),
      });
      cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      if (res.ok && op === 'backup')
        return Buffer.from(await res.arrayBuffer())
          .subarray(0, 15)
          .toString();
      const data = await res.json();
      if (data.rev) rev = data.rev;
      return data;
    };
    try {
      expect((await call('read')).setup).toBe(true);
      const password = 'example-123';
      const admin = await call('setup', { name: 'admin', password, secret: 'test-only' });
      expect(admin.user?.role, admin.error).toBe('Quản trị');
      const save = async (kind: string, fields = {}) => {
        const res = await call('save', { kind, data: { [title]: kind, ...fields } });
        expect(res.error).toBeUndefined();
        return by(res.rows, kind)[0].id;
      };
      await save('account', { 'Vai trò': 'Thủ kho', 'Mật khẩu': password, [status]: 'Hoạt động' });
      await save('account', {
        [title]: 'engineer',
        'Vai trò': 'Kỹ thuật',
        'Mật khẩu': password,
        [status]: 'Hoạt động',
      });
      const customer = await save('customer', { [status]: 'Tiềm năng', 'Điện thoại': '0900000000' });
      const project = await save('project', {
        'Khách hàng': customer,
        [status]: 'Chờ xử lý',
        'Ngân sách': 999999,
      });
      const drawing = { kind: 'project', name: 'Bếp' };
      expect((await call('planner', { id: project, drawing })).error).toBeUndefined();
      const base = {
        [wh]: await save('warehouse'),
        [mat]: await save('material', { 'Đơn vị': 'm', [price]: 1 }),
        [date]: '2026-12-01',
        [qty]: 3,
      };
      await save('in', base);
      const id = await save('reserve', { ...base, [status]: 'Đã giữ' });
      expect((await call('save', { kind: 'out', data: { ...base, [title]: 'out' } })).error).toBeTruthy();
      const done = await call('issue', { kind: 'reserve', id });
      expect(stock(done.rows, base[wh], base[mat]).actual).toBe(0);
      expect((await call('issue', { kind: 'reserve', id })).error).toBeTruthy();
      expect(await call('backup')).toBe('SQLite format 3');
      await call('logout');
      const tech = await call('login', { name: 'engineer', password });
      expect(by(tech.rows, 'customer')).toHaveLength(0);
      expect(by(tech.options, 'project')[0].drawing).toEqual(drawing);
      expect(by(tech.options, 'project')[0]['Ngân sách']).toBeUndefined();
      await call('logout');
      expect((await call('read')).login).toBe(true);
      const warehouse = await call('login', { name: 'account', password });
      expect(warehouse.user.role).toBe('Thủ kho');
      expect(by(warehouse.rows, 'account')).toHaveLength(0);
      expect(by(warehouse.options, 'project')[0].drawing).toBeUndefined();
      expect((await call('planner', { id: project, drawing })).error).toBeTruthy();
      expect(
        (await call('save', { kind: 'staff', data: { [title]: 'x', [status]: 'Đang làm' } })).error,
      ).toBeTruthy();
    } finally {
      server.close();
      vi.unstubAllEnvs();
      await unlink(path).catch(() => {});
    }
  }, 20000);
});
