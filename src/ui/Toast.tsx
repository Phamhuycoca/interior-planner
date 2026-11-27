import { useUi } from './store';

export function Toast() {
  const msg = useUi((s) => s.toast);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}
