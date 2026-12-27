import { useEffect, useState } from 'react';
import { App, Button, Drawer, Spin, Typography } from 'antd';
import { MenuOutlined, ReloadOutlined, LogoutOutlined } from '@ant-design/icons';

import { Navigation } from './routers/RoleMenu';
import { go, syncRoute } from './routers/navigation';
import { resolveRoute } from './routers/routes';
import { ModuleRouter } from './routers/ModuleRouter';
import { Login } from './modules/auth/Login';
import { Editor } from './modules/records/Editor';
import type { DB } from './modules/records/domain';
import type { Draft, Context } from './modules/records/types';
import { useStyles } from './styles/orbit';
type Session = {
  user?: { name: string; role: string; id: string };
  rows: DB;
  options: DB;
  layout: any;
  rev: number;
  setup?: boolean;
  login?: boolean;
};
export default function Orbit() {
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [state, set] = useState<Session>(),
    [draft, edit] = useState<Draft>(),
    [error, fail] = useState(''),
    [nav, show] = useState(false),
    [loading, busy] = useState(false);
  async function act(args: Record<string, any>) {
    busy(true);
    fail('');
    try {
      const res = await fetch('/api/orbit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Orbit': '1' },
        body: JSON.stringify({ ...args, rev: state?.rev }),
      });
      if (args.op === 'backup' && res.ok) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(await res.blob());
        a.download = 'orbit-' + Date.now() + '.sqlite';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        return true;
      }
      if (!res.headers.get('content-type')?.includes('application/json'))
        throw Error('Không kết nối được API Orbit. Kiểm tra máy chủ.');
      const data = await res.json();
      if (data.error) throw Error(data.error);
      if (!data.user) edit(undefined);
      syncRoute(data.user?.role);
      set(data);
      if (!['login', 'logout', 'read', 'setup'].includes(args.op) && data.user)
        message.success('Đã cập nhật');
      return !!data.user;
    } catch (e) {
      const msg = (e as Error).message;
      fail(msg);
      message.error(msg);
      return false;
    } finally {
      busy(false);
    }
  }
  useEffect(() => {
    void act({ op: 'read' });
  }, []);
  const { user, layout } = state || {};
  const p = resolveRoute(location.pathname, user?.role);
  const k = p.key;
  useEffect(() => {
    document.title = (user ? p.label : 'Đăng nhập') + ' · Orbit';
  }, [k, user]);
  if (!state)
    return (
      <div className={styles.login}>
        {error ? (
          <div className={styles.form}>
            <p>{error}</p>
            <Button onClick={() => location.reload()}>Thử kết nối lại</Button>
          </div>
        ) : (
          <Spin />
        )}
      </div>
    );
  if (!user) return <Login setup={state.setup} loading={loading} act={act} />;
  const c: Context = {
    rows: state.rows,
    db: [...state.rows, ...state.options],
    layout,
    role: user.role,
    k,
    act,
    go,
    edit,
  };
  const content = <ModuleRouter context={c} uid={user.id} />;
  if (k === 'planner') return content;
  const menu = <Navigation role={user.role} k={k} brand={layout.brand} />;
  return (
    <div className={styles.root}>
      <aside className={styles.rail}>{menu}</aside>
      <Drawer
        open={nav}
        placement="left"
        size={300}
        closable={false}
        onClose={() => show(false)}
        classNames={{ body: styles.drawerBody }}
      >
        {menu}
      </Drawer>
      <main className={styles.main}>
        <header className={styles.bar}>
          <Button
            className={styles.mobile}
            icon={<MenuOutlined />}
            onClick={() => show(true)}
            aria-label="Menu"
          />
          <b>{layout.brand || 'Orbit'}</b>
          <div className={styles.grow} />
          <Typography.Text type="secondary">
            {user.name} · {user.role}
          </Typography.Text>
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={() => act({ op: 'read' })}
            aria-label="Tải lại"
          />
          <Button icon={<LogoutOutlined />} onClick={() => act({ op: 'logout' })}>
            Đăng xuất
          </Button>
        </header>
        <div className={styles.content}>
          <div className={styles.kicker}>{p.group}</div>
          <h1 className={styles.heading}>{p.label}</h1>
          <div className={styles.sub}>{p.hint}</div>
          {content}
        </div>
      </main>
      {draft && <Editor db={c.db} draft={draft} act={act} close={() => edit(undefined)} />}
    </div>
  );
}
