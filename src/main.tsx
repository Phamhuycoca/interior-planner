import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import App from './App';
import { restoreDraft, startAutosave } from './scene/autosave';
import { useUi } from './ui/store';
import './styles.css';

// Mở lại trang thì khôi phục bản thiết kế gần nhất, rồi mới bật tự lưu (để việc nạp lại không bị coi là thay đổi)
if (restoreDraft()) useUi.getState().showToast('Đã khôi phục bản thiết kế gần nhất');
startAutosave();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={viVN} theme={{ token: { colorPrimary: '#0f766e', borderRadius: 8, fontSize: 14 } }}>
      <AntApp style={{ height: '100%' }}>
        <App />
      </AntApp>
    </ConfigProvider>
  </StrictMode>,
);
