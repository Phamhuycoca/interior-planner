import { Table } from 'antd';
import { displayDate } from '../shared/dates';
export function Grid({
  data,
  compact = false,
  dateColumns = [],
}: {
  data: Record<string, any>[];
  compact?: boolean;
  dateColumns?: string[];
}) {
  const fields = Array.from(new Set(data.flatMap((x) => Object.keys(x))));
  return (
    <Table
      size={compact ? 'small' : 'middle'}
      scroll={{ x: 'max-content' }}
      rowKey="index"
      dataSource={data.map((r, index) => ({ ...r, index }))}
      columns={fields.map((x) => ({
        title: x,
        dataIndex: x,
        sorter: (a: any, b: any) => String(a[x]).localeCompare(String(b[x]), 'vi', { numeric: true }),
        render: (v: any) =>
          dateColumns.includes(x) && v && v !== '—'
            ? displayDate(v)
            : typeof v === 'number'
              ? v.toLocaleString('vi-VN', { maximumFractionDigits: 3 })
              : v || '—',
      }))}
      pagination={{ pageSize: 12, hideOnSinglePage: true }}
    />
  );
}
