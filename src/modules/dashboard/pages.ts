import type { Screen } from '../../routers/types.js';
export default [
  {
    key: 'admin',
    group: 'Chung',
    label: 'Tổng quan',
    hint: 'Thống kê, đơn hàng, tiến độ, cảnh báo tồn kho và lịch đến hạn.',
    path: '/admin',
    states: [],
    next: [],
    required: [],
    optional: ['Ghi chú'],
  },
] satisfies Screen[];
