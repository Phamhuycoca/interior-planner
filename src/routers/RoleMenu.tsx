import { Menu } from 'antd';
import {
  ApartmentOutlined,
  AppstoreOutlined,
  BankOutlined,
  BuildOutlined,
  CarOutlined,
  ControlOutlined,
  HomeOutlined,
  ShoppingOutlined,
  TeamOutlined,
  ToolOutlined,
  WalletOutlined,
} from '@ant-design/icons';

import { allowed, page, routesFor } from './routes';
import { go } from './navigation';
import { useStyles } from '../styles/orbit';
const icons: Record<string, typeof AppstoreOutlined> = {
  sales: ShoppingOutlined,
  products: AppstoreOutlined,
  engineering: BuildOutlined,
  production: ToolOutlined,
  inventory: BankOutlined,
  purchasing: ApartmentOutlined,
  delivery: CarOutlined,
  finance: WalletOutlined,
  hr: TeamOutlined,
  system: ControlOutlined,
};

export function Navigation({ k, role, brand }: { k: string; role: string; brand?: string }) {
  const { styles } = useStyles();
  const available = routesFor(role).filter((x) => !['admin', 'planner'].includes(x.key));
  const groups = [...new Set(available.map((x) => x.group))];
  const p = page(k);
  return (
    <div className={styles.menu}>
      <div className={styles.brand}>
        <BuildOutlined />
        {brand || 'Orbit'}
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[k]}
        defaultOpenKeys={[p.group]}
        onClick={({ key }) => go(key)}
        items={[
          { key: 'admin', label: 'Tổng quan', icon: <HomeOutlined /> },
          ...(allowed(role, 'planner')
            ? [{ key: 'planner', label: 'Nội thất 2D / 3D', icon: <BuildOutlined /> }]
            : []),
          ...groups.map((group) => {
            const children = available.filter((x) => x.group === group);
            const Icon = icons[children[0].path.split('/')[2]] ?? AppstoreOutlined;
            return {
              key: group,
              label: group,
              icon: <Icon />,
              children: children.map(({ key, label }) => ({ key, label })),
            };
          }),
        ]}
      />
    </div>
  );
}
