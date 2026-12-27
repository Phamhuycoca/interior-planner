import { Table } from 'antd';
export function Grid({ data, compact = false }: { data: Record<string, any>[]; compact?: boolean }) {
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
          typeof v === 'number' ? v.toLocaleString('vi-VN', { maximumFractionDigits: 3 }) : v || '—',
      }))}
      pagination={{ pageSize: 12, hideOnSinglePage: true }}
    />
  );
}
