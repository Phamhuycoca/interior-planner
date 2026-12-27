import { useEffect } from 'react';
import { App } from 'antd';
import { useUi } from './store';

/** Cầu nối: các action (ngoài React) gọi showToast, còn hiển thị bằng antd message (đúng theme/locale). */
export function ToastBridge() {
  const { message } = App.useApp();
  const toast = useUi((s) => s.toast);
  useEffect(() => {
    if (toast) message.open({ key: 'toast', content: toast.text, duration: 2.5 });
  }, [toast, message]);
  return null;
}
