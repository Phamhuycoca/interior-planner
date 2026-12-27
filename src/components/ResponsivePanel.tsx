import { useShellStyles } from '../styles/antd';
import type { ReactNode } from 'react';
import { Drawer } from 'antd';

interface Props {
  wide: boolean; // đủ chỗ: hiện như một cột (ẩn/hiện được); không đủ: là ngăn kéo
  placement: 'left' | 'right';
  open: boolean; // chỉ dùng khi là ngăn kéo
  visible?: boolean; // chỉ dùng khi là cột
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function ResponsivePanel({ wide, placement, open, visible = true, onClose, title, children }: Props) {
  const { styles: shellStyles } = useShellStyles();
  if (wide) {
    // Panel luôn được dựng; ẩn bằng cách thu cột về 0 và trượt ra (xem .side trong _layout.scss)
    return (
      <div className={`side side-${placement}${visible ? '' : ' collapsed'}`} aria-hidden={!visible}>
        {children}
      </div>
    );
  }
  return (
    <Drawer
      placement={placement}
      open={open}
      onClose={onClose}
      title={title}
      size={Math.min(340, typeof window === 'undefined' ? 340 : window.innerWidth - 48)}
      classNames={{ body: shellStyles.drawerBody }}
    >
      {children}
    </Drawer>
  );
}
