import { Button, Form, Input } from 'antd';

import { useStyles } from '../../styles/orbit';
import type { Action } from '../records/types';
export function Login({ setup, loading, act }: { setup?: boolean; loading: boolean; act: Action }) {
  const { styles } = useStyles();

  return (
    <div className={styles.login}>
      <div className={styles.form}>
        <div className={styles.kicker}>◉ &nbsp; Orbit / Nội thất</div>
        <h1 className={styles.heading}>{setup ? 'Khởi tạo quản trị viên' : 'Đăng nhập'}</h1>
        <p className={styles.sub}>
          {setup ? 'Tạo tài khoản đầu tiên cho xưởng.' : 'Quản lý công trình, thiết kế và sản xuất.'}
        </p>
        <Form layout="vertical" onFinish={(v) => act({ ...v, op: setup ? 'setup' : 'login' })}>
          <Form.Item name="name" label="Tên đăng nhập" rules={[{ required: true, whitespace: true }]}>
            <Input autoComplete="username" size="large" />
          </Form.Item>
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[{ required: true, min: 8, message: 'Tối thiểu 8 ký tự' }]}
          >
            <Input.Password size="large" autoComplete={setup ? 'new-password' : 'current-password'} />
          </Form.Item>
          {setup && (
            <Form.Item name="secret" label="Mã khởi tạo (để trống nếu chạy local)">
              <Input.Password />
            </Form.Item>
          )}
          <Button type="primary" block htmlType="submit" loading={loading} size="large">
            {setup ? 'Tạo tài khoản' : 'Đăng nhập'}
          </Button>
        </Form>
      </div>
    </div>
  );
}
