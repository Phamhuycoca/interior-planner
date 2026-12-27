import { App, Button, Flex, Input, Select, Space, Table, Tag } from 'antd';
import { useState } from 'react';
import { DateField } from '../../components/DateField';
import { displayDate } from '../../shared/dates';
import dayjs from 'dayjs';
import {
  by,
  find,
  money,
  title,
  date,
  due,
  status,
  qty,
  price,
  refs,
  total,
  lines,
  salary,
  follow,
  lineValue,
  type Row,
} from '../records/domain';
import { report } from '../reports/reports';
import { closed } from '../reports/context';
import { useStyles } from '../../styles/orbit';
import { allowed, page, pages } from '../../routers/routes';
import { Grid } from '../../components/Grid';
import { Tasks } from '../production/Tasks';
import { CutImport } from '../engineering/CutImport';
import { type Context } from '../records/types';
export function Records(c: Context) {
  const { styles } = useStyles(),
    { modal } = App.useApp();
  const { db, rows, k, role, go, edit, act } = c,
    p = page(k);
  const [search, set] = useState(''),
    [mode, setMode] = useState('Danh sách'),
    [a, start] = useState(''),
    [b, end] = useState(''),
    [filter, select] = useState<string>();
  const value = (r: Row, f: string) => (refs[f] ? find(db, r[f])?.[title] : r[f]);
  const match = (r: Record<string, any>) =>
    Object.values(r).join(' ').toLocaleLowerCase().includes(search.toLocaleLowerCase().trim());
  const items = by(rows, k)
    .reverse()
    .filter(
      (r) =>
        (!filter || r[status] === filter) &&
        match({ ...r, ...Object.fromEntries(Object.keys(refs).map((f) => [f, value(r, f)])) }),
    );
  const log = k === 'log',
    isReport = !p.required.length;
  const data = isReport ? report(k, rows, a, b || '9999').filter(match) : [];
  const cols = log
    ? [title, 'Tài khoản', 'Thời điểm', 'Mã chứng từ']
    : [title, ...p.fields.filter((x) => ![title, status, 'Mật khẩu', 'Ghi chú', lines].includes(x))];
  const action = (op: string, r: Row) =>
    modal.confirm({
      title: 'Xác nhận · ' + r[title],
      content:
        op === 'delete'
          ? 'Xóa bản ghi này?'
          : op === 'issue'
            ? 'Xuất toàn bộ số lượng đã giữ?'
            : 'Điều chỉnh tồn hiện tại về số đã đếm?',
      onOk: () => act({ op, kind: k, id: r.id }),
    });
  return (
    <>
      <Flex wrap gap={10} align="center">
        <Input.Search
          className={styles.search}
          placeholder="Tìm tên, mã hoặc nội dung"
          allowClear
          value={search}
          onChange={(e) => set(e.target.value)}
        />
        {p.states.length > 0 && (
          <Select
            placeholder="Trạng thái"
            allowClear
            options={p.states.map((value) => ({ value }))}
            onChange={select}
          />
        )}
        {isReport && !['permissions', 'inventory', 'needs'].includes(k) && (
          <Space wrap>
            <DateField
              aria-label="Từ ngày"
              placeholder="Từ ngày"
              value={a}
              onChange={start}
              maxDate={b ? dayjs(b) : undefined}
            />
            <DateField
              aria-label="Đến ngày"
              placeholder="Đến ngày"
              value={b}
              onChange={end}
              minDate={a ? dayjs(a) : undefined}
            />
          </Space>
        )}
        {k === 'task' && (
          <Select
            value={mode}
            options={['Danh sách', 'Kanban', 'Gantt'].map((value) => ({ value }))}
            onChange={setMode}
          />
        )}
        {k === 'cut' && <CutImport db={db} act={act} />}
        {log ? (
          <Button onClick={() => act({ op: 'backup' })}>Sao lưu SQLite</Button>
        ) : (
          !isReport && (
            <Button type="primary" onClick={() => edit({ kind: k, data: {} })}>
              + Tạo mới
            </Button>
          )
        )}
      </Flex>
      {mode !== 'Danh sách' ? (
        <Tasks {...c} items={items} mode={mode} />
      ) : (
        <div className={styles.box}>
          {isReport ? (
            <Grid data={data} compact={c.layout.compact} dateColumns={['Hạn', 'Lịch tiếp theo']} />
          ) : (
            <Table<Row>
              expandable={
                p.fields.includes(lines)
                  ? {
                      expandedRowRender: (r) => (
                        <>
                          <b>
                            {value(r, 'Chi nhánh') || c.layout.brand || 'Orbit'} · {p.label} · {r[title]}
                          </b>
                          <p>
                            {value(r, 'Khách hàng')} · {displayDate(r[date])}
                          </p>
                          <Grid
                            compact
                            data={r[lines].map((l: Row) => ({
                              'Sản phẩm': value(l, 'Sản phẩm'),
                              'Khu vực': l['Khu vực'],
                              'Quy cách (mm)': ['Dài (mm)', 'Rộng (mm)', 'Dày (mm)']
                                .map((f) => l[f])
                                .filter(Boolean)
                                .join(' × '),
                              'Đơn vị': l['Đơn vị'],
                              [qty]: l[qty],
                              [price]: l[price],
                              'Thành tiền': lineValue(l),
                            }))}
                          />
                          <p>
                            Chiết khấu {r['Chiết khấu (%)'] || 0}% · Phụ phí {money(r['Phụ phí'] || 0)} ₫ ·
                            VAT {r['VAT (%)'] || 0}%
                          </p>
                          <strong>Tổng cộng {money(total(r))} ₫</strong>
                        </>
                      ),
                    }
                  : undefined
              }
              size={c.layout.compact ? 'small' : 'middle'}
              dataSource={items}
              rowKey="id"
              scroll={{ x: 'max-content' }}
              pagination={{ pageSize: 10, hideOnSinglePage: true }}
              columns={[
                {
                  title: log ? 'Thao tác' : 'Tên / nội dung',
                  render: (_, r) => (
                    <div>
                      <b>{r[title]}</b>
                      <div>
                        <small>{r.id.slice(0, 8)}</small>
                      </div>
                    </div>
                  ),
                },
                ...(p.states.length
                  ? [
                      {
                        title: status,
                        render: (_: unknown, r: Row) => (
                          <Tag color={closed(r) ? 'default' : 'cyan'}>{r[status]}</Tag>
                        ),
                      },
                    ]
                  : []),
                ...(p.fields.includes(lines) || ['pay', 'piece', 'purchase'].includes(k)
                  ? [
                      {
                        title: 'Thành tiền',
                        render: (_: unknown, r: Row) =>
                          money(k === 'pay' ? salary(db, r) : r[lines] ? total(r) : r[qty] * r[price]) + ' ₫',
                      },
                    ]
                  : []),
                ...cols.slice(1).map((f) => ({
                  title: f,
                  render: (_: unknown, r: Row) => {
                    const v = value(r, f);
                    if (f === date || f === due || f.startsWith('Ngày ')) return displayDate(v);
                    return typeof v === 'number' ? (
                      v.toLocaleString('vi-VN')
                    ) : typeof v === 'string' && /^https:\/\//.test(v) ? (
                      <a href={v} target="_blank" rel="noreferrer">
                        Mở tài liệu
                      </a>
                    ) : (
                      v || '—'
                    );
                  },
                })),
                ...(log
                  ? []
                  : [
                      {
                        title: 'Thao tác',
                        fixed: 'right' as const,
                        render: (_: unknown, r: Row) => (
                          <Space size={4}>
                            {!r.processed && !r.source && (
                              <Button size="small" onClick={() => edit({ kind: k, id: r.id, data: r })}>
                                Sửa
                              </Button>
                            )}
                            {p.next.some((n) => allowed(role, pages.find((x) => x.label === n)!.key)) && (
                              <Select
                                size="small"
                                placeholder="Tạo tiếp"
                                value={null}
                                options={pages
                                  .filter((x) => p.next.includes(x.label) && allowed(role, x.key))
                                  .map((x) => ({ value: x.key, label: x.label }))}
                                onChange={(key: string | null) => {
                                  if (key) edit({ kind: key, data: follow(r, key) });
                                }}
                              />
                            )}
                            {k === 'project' && allowed(role, 'planner') && (
                              <Button size="small" onClick={() => go('planner?project=' + r.id)}>
                                2D/3D
                              </Button>
                            )}
                            {k === 'reserve' && r[status] === 'Đã giữ' && (
                              <>
                                <Button
                                  size="small"
                                  onClick={() =>
                                    act({
                                      op: 'save',
                                      kind: k,
                                      id: r.id,
                                      data: { ...r, [status]: 'Đã giải phóng' },
                                    })
                                  }
                                >
                                  Giải phóng
                                </Button>
                                <Button size="small" onClick={() => action('issue', r)}>
                                  Xuất
                                </Button>
                              </>
                            )}
                            {k === 'count' && !r.processed && (
                              <Button size="small" onClick={() => action('adjust', r)}>
                                Điều chỉnh
                              </Button>
                            )}
                            {!r.processed && !r.source && (
                              <Button size="small" danger onClick={() => action('delete', r)}>
                                Xóa
                              </Button>
                            )}
                          </Space>
                        ),
                      },
                    ]),
              ]}
            />
          )}
        </div>
      )}
    </>
  );
}
