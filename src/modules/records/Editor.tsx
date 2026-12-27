import { useState } from 'react';
import { DateField } from '../../components/DateField';
import { Button, Form, Input, InputNumber, Select, Modal, Typography, Flex } from 'antd';
import {
  type DB,
  type Row,
  by,
  find,
  refs,
  numeric,
  positive,
  title,
  status,
  date,
  due,
  lines,
  product,
  qty,
  price,
  total,
  money,
  salary,
  today,
  lineFields,
} from '../records/domain';
import { useStyles } from '../../styles/orbit';
import { roles } from '../../routers/roles';
import { page } from '../../routers/routes';
import { type Action, type Draft } from '../records/types';
export const options = (xs: string[]) => xs.map((value) => ({ label: value, value }));
const dimensions = ['Dài (mm)', 'Rộng (mm)', 'Dày (mm)'];
export function Editor({ draft, db, act, close }: { draft: Draft; db: DB; act: Action; close: () => void }) {
  const [form] = Form.useForm();
  const { styles } = useStyles();
  const [busy, setBusy] = useState(false);
  const p = page(draft.kind);
  const v = Form.useWatch([], form) || {};
  const ref = (f: string) =>
    by(db, refs[f]).map((r) => ({ value: r.id, label: r[title] + ' · ' + r.id.slice(0, 6) }));
  function field(f: string, i?: number) {
    const required =
      i == null
        ? p.required.includes(f) || (f === 'Mật khẩu' && !draft.id)
        : [product, qty, price, 'Đơn vị'].includes(f);
    const name = i == null ? f : [i, f];
    let choices: string[] | undefined;
    if (f === status) choices = p.states;
    if (f === 'Vai trò') choices = Object.keys(roles);
    if (f === 'Chỉ cạnh') choices = ['1D', '2D', '1R', '2R', '1D1R', '2D1R', '1D2R', '2D2R', '4'];
    if (f === 'Hướng vân') choices = ['Dọc', 'Ngang', 'Không vân'];
    const label =
      f === title
        ? p.key === 'account'
          ? 'Tên đăng nhập'
          : p.key === 'diary'
            ? 'Nội dung'
            : 'Tên / nội dung'
        : f;
    return (
      <Form.Item
        key={f}
        label={label}
        name={name}
        rules={[{ required, message: 'Nhập ' + label, whitespace: !numeric(f) }]}
      >
        {refs[f] ? (
          <Select
            allowClear
            showSearch={{ optionFilterProp: 'label' }}
            options={ref(f)}
            placeholder={'Chọn ' + f.toLowerCase()}
            onChange={(id) => {
              const row = find(db, id);
              if (!row) return;
              if (i != null && f === product)
                for (const x of ['Đơn vị', price, ...dimensions]) form.setFieldValue([lines, i, x], row[x]);
              if (f === 'Danh mục' && row['Đơn vị']) form.setFieldValue('Đơn vị', row['Đơn vị']);
              if (f === 'Đơn mua' && p.key !== 'expense') {
                form.setFieldsValue({ 'Vật tư': row['Vật tư'], [qty]: row[qty], [price]: row[price] });
              }
              if (f === 'Đơn hàng' && p.key === 'job' && row[lines]?.length === 1)
                form.setFieldsValue({ [product]: row[lines][0][product], [qty]: row[lines][0][qty] });
              if (f === 'Báo giá' || f === 'Hợp đồng')
                for (const x of p.fields)
                  if (![title, status, date, f].includes(x) && row[x] != null) form.setFieldValue(x, row[x]);
              if (f === 'Công đoạn') form.setFieldValue('Tổ đội', row['Tổ đội']);
              if (f === 'Công trình' && row['Khách hàng'])
                form.setFieldValue('Khách hàng', row['Khách hàng']);
            }}
          />
        ) : choices ? (
          <Select allowClear options={options(choices)} />
        ) : numeric(f) ? (
          <InputNumber
            className={styles.full}
            min={positive(f) && !(f === qty && p.key === 'count') ? 0.000001 : 0}
            max={f.includes('(%)') ? 100 : undefined}
          />
        ) : f === 'Mật khẩu' ? (
          <Input.Password autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" />
        ) : f === date || f === due || f.startsWith('Ngày ') ? (
          <DateField withTime={f === due} />
        ) : f === 'Ghi chú' || f.includes('Kết quả') ? (
          <Input.TextArea rows={2} />
        ) : (
          <Input
            placeholder={
              f === 'Đơn vị'
                ? 'm, m², m³, cái…'
                : ['Bản vẽ', 'Biên bản', 'Ảnh tham khảo'].includes(f)
                  ? 'Liên kết tài liệu'
                  : undefined
            }
          />
        )}
      </Form.Item>
    );
  }
  return (
    <Modal
      title={(draft.id ? 'Chỉnh sửa · ' : 'Tạo · ') + p.label}
      open
      onCancel={close}
      width={p.fields.includes(lines) ? 920 : 700}
      okText="Lưu"
      cancelText="Đóng"
      confirmLoading={busy}
      onOk={() => form.submit()}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ [status]: p.states[0], [date]: today(), [lines]: [{ [qty]: 1 }], ...draft.data }}
        onFinish={async (data) => {
          setBusy(true);
          try {
            if (await act({ op: 'save', kind: p.key, id: draft.id, data })) close();
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className={styles.grid}>{p.fields.filter((f) => f !== lines).map((f) => field(f))}</div>
        {p.fields.includes(lines) && (
          <Form.List name={lines}>
            {(items, { add, remove }) => (
              <>
                {items.map(({ key, name }) => (
                  <div className={styles.box} key={key}>
                    <Flex justify="space-between">
                      <b>Hạng mục {name + 1}</b>
                      <Button type="text" danger onClick={() => remove(name)}>
                        Bỏ
                      </Button>
                    </Flex>
                    <div className={styles.line}>{lineFields.map((f) => field(f, name))}</div>
                  </div>
                ))}
                <Button onClick={() => add({ [qty]: 1 })}>+ Thêm hạng mục</Button>
                <Typography.Title level={4}>Tổng cộng {money(total(v as Row))} ₫</Typography.Title>
                <Typography.Text type="secondary">
                  m theo dài · m² theo dài × rộng · m³ theo dài × rộng × dày. Kích thước nhập bằng mm.
                </Typography.Text>
              </>
            )}
          </Form.List>
        )}
        {p.key === 'pay' && v[date] && (
          <strong>
            Thực lĩnh tháng {v[date].slice(0, 7)} · {money(salary(db, v as Row))} ₫
          </strong>
        )}
      </Form>
    </Modal>
  );
}
