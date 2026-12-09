import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Loading } from '../components/ui';
import { Toasts } from '../components/Toasts';
import { useRealtime } from '../realtime/socket';
import { baseUI, hydrateSession, useBaseUI, usePalette } from '../state/base-ui';

/** Gốc ứng dụng: nạp phiên, chặn màn hình khi chưa đăng nhập, nhận khuyến nghị Hub (UC21) qua WebSocket. */
export default function RootLayout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void hydrateSession().finally(() => setReady(true));
  }, []);
  return (
    <SafeAreaProvider>
      {ready ? <Shell /> : <Splash />}
    </SafeAreaProvider>
  );
}

function Splash() {
  const p = usePalette();
  return (
    <View style={{ flex: 1, backgroundColor: p.bg, justifyContent: 'center' }}>
      <Loading />
    </View>
  );
}

function Shell() {
  const p = usePalette();
  const { currentUser, themeMode } = useBaseUI();
  const segments = useSegments();
  const router = useRouter();
  const onLogin = segments[0] === 'login';

  useEffect(() => {
    const authed = currentUser?.role === 'STUDENT';
    if (!authed && !onLogin) router.replace('/login');
    if (authed && onLogin) router.replace('/home');
  }, [currentUser, onLogin, router]);

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <StatusBar style={themeMode === 'DARK' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.bg }, animation: 'slide_from_right' }} />
      {currentUser && <RealtimeListener />}
      <Toasts />
    </View>
  );
}

function RealtimeListener() {
  const t = baseUI.t;
  useRealtime<{ hubName: string; reason: string }>('student:redirect', (p) => baseUI.showMessage(`${t('st.redirect')}: ${t('st.redirectDesc', { hub: p.hubName, reason: p.reason })}`, 'info'));
  useRealtime<{ studentId?: string; vehicleId?: string }>('reservation:expired', () => baseUI.showMessage(t('pu.expiredNote'), 'info'));
  return null;
}
