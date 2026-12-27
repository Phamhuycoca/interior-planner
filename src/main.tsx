import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App as AntApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import Orbit from './App';
import { plannerTheme, useShellStyles } from './styles/antd';
import './styles/global.scss';

function Root() {
  const { styles } = useShellStyles();
  return (
    <AntApp className={styles.app}>
      <Orbit />
    </AntApp>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={viVN} theme={plannerTheme}>
      <Root />
    </ConfigProvider>
  </StrictMode>,
);
