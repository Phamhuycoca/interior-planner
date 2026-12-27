import type { Screen } from '../../routers/types.js';
export default [
  {
    key: 'login',
    group: 'Chung',
    label: 'Đăng nhập',
    hint: 'Xác thực và chuyển về màn hình theo quyền truy cập.',
    path: '/login',
    states: [],
    next: [],
    required: ['Tên đăng nhập', 'mật khẩu'],
    optional: ['Ghi chú'],
  },
] satisfies Screen[];
