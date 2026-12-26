import type { CardProps, DrawerProps, ThemeConfig } from 'antd';
import type { CSSProperties } from 'react';

const primary = '#0f766e';

export const plannerTheme = {
  token: { colorPrimary: primary, borderRadius: 8, fontSize: 14 },
} satisfies ThemeConfig;

export const uiStyles = {
  app: { height: '100%', '--planner-primary': primary } as CSSProperties,
  divider: { margin: '0 2px', height: 20 },
  flush: { margin: 0 },
  panelTitle: { margin: '0 0 8px' },
  sectionTitle: { margin: '14px 0 8px' },
  subsectionTitle: { margin: '16px 0 8px' },
  caption: { fontSize: 12 },
  price: { fontSize: 12, color: primary },
  note: { display: 'block', fontSize: 12 },
  fieldNote: { display: 'block', marginTop: 6, fontSize: 12 },
  fullWidth: { width: '100%' },
  numberInput: { flex: 1, minWidth: 0 },
} satisfies Record<string, CSSProperties>;

export const cardStyles = {
  catalog: { root: { userSelect: 'none' }, body: { padding: 8 } },
  compact: { body: { padding: 6 } },
  template: { body: { padding: 6, textAlign: 'center' } },
} satisfies Record<string, CardProps['styles']>;

export const drawerStyles = { body: { padding: 0 } } satisfies DrawerProps['styles'];
