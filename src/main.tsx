import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import App from './app/App';
import { restoreDraft, startAutosave } from './project/autosave';
import { useUi } from './ui/store';
import { plannerTheme, useShellStyles } from './ui/antd';
import './app/styles/index.scss';

// Mở lại trang thì khôi phục bản thiết kế gần nhất, rồi mới bật tự lưu (để việc nạp lại không bị coi là thay đổi)
if (restoreDraft()) useUi.getState().showToast('Đã khôi phục bản thiết kế gần nhất');
startAutosave();

function Planner() {
  const { styles } = useShellStyles();
  return <AntApp className={styles.app}><App /></AntApp>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={viVN} theme={plannerTheme}>
      <Planner />
    </ConfigProvider>
  </StrictMode>,
);
