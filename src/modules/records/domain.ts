import { roles } from '../../routers/roles.js';
import { page } from '../../routers/routes.js';
export const dashboardCards = ['order', 'project', 'job', 'task', 'customer', 'purchase'];
export type Row = { id: string; kind: string; [key: string]: any };
export type DB = Row[];
export const title = 'Tên / nội dung',
  status = 'Trạng thái',
  qty = 'Số lượng',
  price = 'Đơn giá',
  date = 'Ngày',
  due = 'Hạn / lịch hẹn',
  mat = 'Vật tư',
  wh = 'Kho',
  staff = 'Nhân viên',
  project = 'Công trình',
  order = 'Đơn hàng',
  purchase = 'Đơn mua',
  product = 'Sản phẩm',
  job = 'Lệnh sản xuất',
  customer = 'Khách hàng',
  amount = 'Số tiền',
  fund = 'Quỹ / tài khoản',
  lines = 'Hạng mục';
export const refs: Record<string, string> = {
  'Khách hàng': 'customer',
  'Công trình': 'project',
  'Đơn hàng': 'order',
  'Đơn mua': 'purchase',
  'Vật tư': 'material',
  Kho: 'warehouse',
  'Kho nhận': 'warehouse',
  'Nhân viên': 'staff',
  'Sản phẩm': 'product',
  'Lệnh sản xuất': 'job',
  'Nhà cung cấp': 'supplier',
  'Thiết bị': 'machine',
  'Danh mục': 'category',
  'Tổ đội': 'team',
  'Công đoạn': 'stage',
  'Chi nhánh': 'branch',
  'Báo giá': 'quote',
  'Hợp đồng': 'contract',
  'Đề nghị mua': 'request',
  'Chất liệu': 'finish',
};
export const numeric = (f: string) =>
  /^(Số lượng|Đơn giá|Số công|Số lỗi|Số tiền|Ngân sách|Nguyên giá|Phụ phí|Chi phí|Tồn tối thiểu|Sản lượng|Giờ tăng ca|Phụ cấp|Khấu trừ)|\(mm\)|\(%\)/.test(
    f,
  );
export const positive = (f: string) => f === qty || f === amount || f.includes('(mm)');
export const by = (db: DB, k: string) => db.filter((r) => r.kind === k);
export const find = (db: DB, id: string) => db.find((r) => r.id === id);
export const sum = (a: DB, fn: (r: Row) => number) => a.reduce((s, r) => s + (Number(fn(r)) || 0), 0);
export const money = (v: number) => Math.round(v).toLocaleString('vi-VN');
export function lineValue(l: Row) {
  const u = String(l['Đơn vị']).trim().toLowerCase().replace('m2', 'm²').replace('m3', 'm³'),
    a = l['Dài (mm)'] / 1000,
    b = l['Rộng (mm)'] / 1000,
    c = l['Dày (mm)'] / 1000;
  return l[price] * l[qty] * (u === 'm²' ? a * b : u === 'm³' ? a * b * c : u === 'm' ? a : 1);
}
export const total = (r: Row) =>
  Math.round(
    (sum(r[lines] || [], lineValue) * (1 - (r['Chiết khấu (%)'] || 0) / 100) + (r['Phụ phí'] || 0)) *
      (1 + (r['VAT (%)'] || 0) / 100),
  );
export function stock(db: DB, w: string, m: string) {
  let actual = 0,
    held = 0;
  for (const r of db)
    if (r[mat] === m) {
      if (r['Kho nhận'] === w && r.kind === 'transfer') actual += r[qty];
      if (r[wh] !== w) continue;
      if (r.kind === 'in') actual += r[qty];
      if (['out', 'transfer', 'return'].includes(r.kind)) actual -= r[qty];
      if (r.kind === 'reserve' && r[status] === 'Đã giữ') held += r[qty];
    }
  return { actual, held, available: actual - held };
}
export function payroll(db: DB, id: string, from: string, to: string) {
  const person = find(db, id),
    rows = db.filter((r) => r[staff] === id && r[date] >= from && r[date] <= to);
  const days = sum(by(rows, 'time'), (r) => r['Số công']),
    ot = sum(by(rows, 'time'), (r) => r['Giờ tăng ca']),
    piece = sum(by(rows, 'piece'), (r) => r[qty] * r[price]),
    advance = sum(by(rows, 'advance'), (r) => r[amount]);
  const pay =
    days * (person?.['Đơn giá ngày công'] || 0) + ot * (person?.['Đơn giá tăng ca'] || 0) + piece - advance;
  return { 'Số công': days, 'Giờ tăng ca': ot, 'Lương khoán': piece, 'Tạm ứng': advance, Lương: pay };
}
export function salary(db: DB, r: Row) {
  const month = r[date].slice(0, 7);
  return (
    payroll(db, r[staff], month + '-01', month + '-31')['Lương'] + (r['Phụ cấp'] || 0) - (r['Khấu trừ'] || 0)
  );
}
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
export function follow(r: Row, k: string) {
  const data: Record<string, any> = { [title]: r[title] };
  for (const f of page(k).fields) {
    if (f === status || f === date || f === due) continue;
    if (refs[f] === r.kind) data[f] = r.id;
    else if (r[f] != null) data[f] = r[f];
  }
  if (k === 'job' && r[lines]?.length === 1) {
    data[product] = r[lines][0][product];
    data[qty] = r[lines][0][qty];
  }
  if (k === 'income') data[amount] = total(r);
  if (k === 'expense') data[amount] = r[qty] * r[price];
  return data;
}

export const lineFields = [product, 'Khu vực', 'Đơn vị', qty, price, 'Dài (mm)', 'Rộng (mm)', 'Dày (mm)'];
export function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Error(msg);
}
export function validate(db: DB, r: Row) {
  const p = page(r.kind);
  for (const f of p.required) check(r[f] != null && String(r[f]).trim(), 'Thiếu ' + f);
  if (p.states.length) check(p.states.includes(r[status]), 'Trạng thái không hợp lệ');
  function validateField(obj: Row, f: string) {
    const v = obj[f];
    if (v == null || v === '') return;
    if (refs[f]) check(find(db, v)?.kind === refs[f], 'Không tìm thấy ' + f);
    if (numeric(f))
      check(
        Number.isFinite(v) &&
          v >= 0 &&
          (!positive(f) || v > 0 || (r.kind === 'count' && f === qty)) &&
          (!f.includes('(%)') || v <= 100),
        'Kiểm tra ' + f,
      );
    else if (f !== lines) check(typeof v === 'string', 'Sai kiểu ' + f);
    if (f === date || f === due || f.startsWith('Ngày '))
      check(
        /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
        'Ngày không hợp lệ',
      );
  }
  for (const f of p.fields) validateField(r, f);
  if (p.fields.includes(lines)) {
    check(Array.isArray(r[lines]) && r[lines].length, 'Thêm ít nhất một hạng mục');
    for (const l of r[lines]) {
      for (const f of lineFields) validateField(l, f);
      check(
        l[product] && l['Đơn vị'] && l[qty] > 0 && l[price] != null && isFinite(lineValue(l)),
        'Kiểm tra sản phẩm, giá và kích thước hạng mục',
      );
    }
  }
  if (r[customer])
    for (const link of [project, 'Báo giá', 'Hợp đồng']) {
      if (r[link])
        check(find(db, r[link])?.[customer] === r[customer], link + ' không thuộc khách hàng đã chọn');
    }
  if (r.kind === 'transfer') check(r[wh] !== r['Kho nhận'], 'Hai kho phải khác nhau');
  if (r.kind === 'account') {
    check(Object.prototype.hasOwnProperty.call(roles, r['Vai trò']), 'Sai vai trò');
    check(
      !db.some((x) => x.kind === 'account' && x.id !== r.id && x[title] === r[title]),
      'Tên đăng nhập đã có',
    );
  }
  if (r.kind === 'pay')
    check(
      !db.some(
        (x) =>
          x.kind === 'pay' &&
          x.id !== r.id &&
          x[staff] === r[staff] &&
          x[date].slice(0, 7) === r[date].slice(0, 7),
      ),
      'Đã có bảng lương tháng này',
    );
  if (r.kind === 'cut') check(Number.isInteger(r[qty]), 'Số chi tiết phải là số nguyên');
  if (r[date] && r[due]) check(r[date] <= r[due], 'Hạn phải từ ngày bắt đầu');
}
export function validateLedger(db: DB) {
  for (const r of db) {
    if (r[wh] && r[mat])
      check(stock(db, r[wh], r[mat]).available >= -1e-8, 'Không đủ tồn khả dụng sau khi trừ phần đã giữ');
    if (r[purchase] && ['return', 'in'].includes(r.kind)) {
      const po = find(db, r[purchase])!;
      check(po && po[mat] === r[mat], 'Vật tư khác đơn mua');
      check(
        sum(
          by(db, r.kind).filter((x) => x[purchase] === po.id),
          (x) => x[qty],
        ) <= po[qty],
        'Vượt số lượng đơn mua',
      );
    }
  }
}
