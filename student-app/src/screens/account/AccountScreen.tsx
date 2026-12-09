import { formatDateTime, formatRange, initials, type Language, type PrivateVehicleView, type RentalView, type ReservationView, type ThemeMode } from '@ehub/ui-common';
import { useFocusEffect, useRouter } from 'expo-router';
import { Languages, LogOut, Moon, PlugZap, Server, SquareParking, Sun } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { API_BASE_URL } from '../../api/config';
import { studentApi } from '../../api/student-api';
import { TabBar } from '../../components/TabBar';
import { Badge, Btn, Card, KV, Row, Screen, SectionTitle, T, type Tone } from '../../components/ui';
import { disconnectRealtime, useSelfRefresh } from '../../realtime/socket';
import { baseUI, useBaseUI, usePalette, useT } from '../../state/base-ui';
import { VehicleIcon } from '../../components/VehicleIcon';

const statusTone = (s: ReservationView['status']): Tone => (s === 'ACTIVE' || s === 'APPROVED' ? 'success' : s === 'PENDING_APPROVAL' ? 'warning' : s === 'FULFILLED' ? 'primary' : 'neutral');

/** Tài khoản: đơn đặt trước (hủy được), xe cá nhân, giao diện sáng/tối và ngôn ngữ (UC10), đăng xuất. */
export function AccountScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const { currentUser, themeMode, language } = useBaseUI();
  const [reservations, setReservations] = useState<ReservationView[]>([]);
  const [vehicles, setVehicles] = useState<PrivateVehicleView[]>([]);
  const [rental, setRental] = useState<RentalView | null>(null);

  const load = useCallback(() => {
    studentApi.myReservations().then(setReservations).catch(() => undefined);
    studentApi.privateVehicles().then(setVehicles).catch(() => undefined);
    studentApi.currentRental().then(setRental).catch(() => setRental(null));
  }, []);
  useFocusEffect(load);
  useSelfRefresh(load);

  const cancel = async (r: ReservationView) => {
    try {
      await studentApi.cancelReservation(r.reservationId);
      baseUI.showMessage(`${r.reservationId} · ${t('reservationStatus.CANCELLED')}`, 'success');
      load();
    } catch (e) {
      baseUI.showError(e);
    }
  };

  const logout = async () => {
    await baseUI.logout();
    disconnectRealtime();
    router.replace('/login');
  };

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <Screen>
        <T size={24} weight="800">{t('ac.title')}</T>
        <Card>
          <Row>
            <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: p.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <T size={20} weight="800" color={p.primaryText}>{initials(currentUser?.fullName ?? 'SV')}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T size={18} weight="800">{currentUser?.fullName}</T>
              <T size={13} subtle>{currentUser?.email}</T>
            </View>
          </Row>
          <KV label={t('ac.studentCode')} value={currentUser?.studentCode ?? '—'} valueMono />
          <KV label={t('ac.university')} value={currentUser?.university ?? '—'} />
        </Card>

        <SectionTitle title={t('ac.myReservations')} />
        {reservations.length === 0 ? (
          <T muted>{t('ac.noReservations')}</T>
        ) : (
          reservations.slice(0, 10).map((r) => {
            const Icon = r.kind === 'PARKING' ? SquareParking : PlugZap;
            return (
              <Card key={r.reservationId} style={{ paddingVertical: 12 }}>
                <Row>
                  {r.kind === 'VEHICLE' ? <VehicleIcon type={r.vehicle?.vehicleType} size={18} color={p.primary} /> : <Icon size={18} color={p.primary} />}
                  <T weight="700" style={{ flex: 1 }}>{r.resourceLabel}</T>
                  <Badge label={t(`reservationStatus.${r.status}`)} tone={statusTone(r.status)} />
                </Row>
                <T size={13} muted>
                  <T size={13} monoFont>{r.reservationId}</T> · {r.hub.name}
                </T>
                <T size={12.5} subtle monoFont>
                  {r.kind === 'CHARGING' && r.timeSlot ? formatRange(r.timeSlot.start, r.timeSlot.end) : formatDateTime(r.kind === 'PARKING' ? r.arrivalTime ?? r.createdAt : r.createdAt)}
                  {r.assignedPointCode ? ` · ${r.assignedPointCode}` : ''}
                </T>
                {r.kind === 'VEHICLE' && r.status === 'FULFILLED' && rental && rental.vehicle.vehicleId === r.vehicle?.vehicleId && (
                  <Row style={{ justifyContent: 'flex-end' }}>
                    <Btn small title={t('ac.viewTrip')} onPress={() => router.push('/trip')} />
                  </Row>
                )}
                {r.isActive && (
                  <Row style={{ justifyContent: 'flex-end' }}>
                    {r.kind === 'VEHICLE' && <Btn small variant="ghost" title={t('st.scanQr')} onPress={() => router.push('/pickup')} />}
                    <Btn small variant="secondary" title={t('ac.cancel')} onPress={() => cancel(r)} />
                  </Row>
                )}
              </Card>
            );
          })
        )}

        <SectionTitle title={t('ac.privateVehicles')} />
        {vehicles.map((v) => (
          <Card key={v.vehicleId} style={{ paddingVertical: 10 }}>
            <Row>
              <VehicleIcon type={v.vehicleType} size={18} color={p.textMuted} />
              <View style={{ flex: 1 }}>
                <T weight="700" monoFont>{v.plateNumber}</T>
                <T size={12.5} subtle>{v.modelName} · {t(`vehicleType.${v.vehicleType}`)}</T>
              </View>
              <Badge label={`${v.batteryLevel}%`} tone={v.batteryLevel < 20 ? 'danger' : 'success'} dot={false} />
            </Row>
          </Card>
        ))}

        <SectionTitle title={t('set.preferences')} />
        <Card>
          <Row>
            {themeMode === 'DARK' ? <Moon size={18} color={p.textMuted} /> : <Sun size={18} color={p.textMuted} />}
            <T weight="600" style={{ flex: 1 }}>{t('common.theme')}</T>
            <Seg<ThemeMode> value={themeMode} options={[{ v: 'LIGHT', l: t('common.light') }, { v: 'DARK', l: t('common.dark') }]} onChange={(m) => baseUI.switchTheme(m)} />
          </Row>
          <Row>
            <Languages size={18} color={p.textMuted} />
            <T weight="600" style={{ flex: 1 }}>{t('common.language')}</T>
            <Seg<Language> value={language} options={[{ v: 'VI', l: 'Tiếng Việt' }, { v: 'EN', l: 'English' }]} onChange={(l) => baseUI.changeLanguage(l)} />
          </Row>
          <Row>
            <Server size={18} color={p.textMuted} />
            <T size={12.5} subtle monoFont style={{ flex: 1 }}>{t('ac.server')}: {API_BASE_URL}</T>
          </Row>
        </Card>
        <Btn title={t('common.logout')} variant="secondary" icon={<LogOut size={18} color={p.dangerText} />} onPress={logout} />
      </Screen>
      <TabBar active="account" />
    </View>
  );
}

function Seg<V extends string>({ value, options, onChange }: { value: V; options: { v: V; l: string }[]; onChange: (v: V) => void }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: p.border, borderRadius: 10, padding: 3, backgroundColor: p.surfaceAlt }}>
      {options.map((o) => (
        <Pressable key={o.v} onPress={() => onChange(o.v)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7, backgroundColor: o.v === value ? p.surface : 'transparent' }}>
          <T size={12.5} weight={o.v === value ? '700' : '500'} muted={o.v !== value}>{o.l}</T>
        </Pressable>
      ))}
    </View>
  );
}
