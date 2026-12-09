import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { Loading } from './components/ui/primitives';
import { Toasts } from './components/ui/Toasts';
import { baseUI, useBaseUI } from './core/base-ui';
import { ChargingPage } from './pages/charging/ChargingPage';
import { DispatchPage } from './pages/dispatch/DispatchPage';
import { TransferDetailPage } from './pages/dispatch/TransferDetailPage';
import { HubsPage } from './pages/hubs/HubsPage';
import { IncidentDetailPage } from './pages/incidents/IncidentDetailPage';
import { IncidentsPage } from './pages/incidents/IncidentsPage';
import { LoginPage } from './pages/login/LoginPage';
import { OverviewPage } from './pages/overview/OverviewPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { SimulationPage } from './pages/simulation/SimulationPage';

/** Gán bảng màu sáng / tối (UC10) thành biến CSS trên thẻ gốc. */
function useThemeVariables() {
  const { themeMode, language } = useBaseUI();
  useEffect(() => {
    const palette = baseUI.palette;
    const root = document.documentElement;
    Object.entries(palette).forEach(([key, value]) => {
      if (key === 'mode') return;
      root.style.setProperty(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, String(value));
    });
    root.style.colorScheme = themeMode === 'DARK' ? 'dark' : 'light';
    root.lang = language === 'EN' ? 'en' : 'vi';
  }, [themeMode, language]);
}

export function App() {
  useThemeVariables();
  const { currentUser, token } = useBaseUI();
  const [restoring, setRestoring] = useState(Boolean(token) && !currentUser);

  useEffect(() => {
    if (token && !currentUser) void baseUI.restoreSession().finally(() => setRestoring(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (restoring) return <Loading />;

  const authed = currentUser?.role === 'OPERATOR';
  return (
    <>
      <Routes>
        <Route path="/login" element={authed ? <Navigate to="/overview" replace /> : <LoginPage />} />
        <Route
          path="/*"
          element={
            authed ? (
              <AppLayout>
                <Routes>
                  <Route path="/overview" element={<OverviewPage />} />
                  <Route path="/hubs" element={<HubsPage />} />
                  <Route path="/hubs/:hubId" element={<HubsPage />} />
                  <Route path="/incidents" element={<IncidentsPage />} />
                  <Route path="/incidents/:incidentId" element={<IncidentDetailPage />} />
                  <Route path="/dispatch" element={<DispatchPage />} />
                  <Route path="/dispatch/transfers/:requestId" element={<TransferDetailPage />} />
                  <Route path="/charging" element={<ChargingPage />} />
                  <Route path="/simulation" element={<SimulationPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/overview" replace />} />
                </Routes>
              </AppLayout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
      </Routes>
      <Toasts />
    </>
  );
}
