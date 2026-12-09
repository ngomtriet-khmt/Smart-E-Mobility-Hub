import { campusParts, formatDistance, formatDuration, type HubRecommendationView, type RentalView, type ReservationView } from '@ehub/ui-common';
import { useFocusEffect, useRouter } from 'expo-router';
import { Bike, Bell, ChevronRight, MapPin, PlugZap, ScanLine, Search, SquareParking, Timer } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { studentApi } from '../../api/student-api';
import { CampusMap } from '../../components/CampusMap';
import { TabBar } from '../../components/TabBar';
import { Badge, Card, IconCircle, Row, Screen, SectionTitle, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { baseUI, useBaseUI, usePalette, useT } from '../../state/base-ui';
import { VehicleIcon } from '../../components/VehicleIcon';
import { useSelfRefresh } from '../../realtime/socket';

/** S02 – Trang chủ sinh viên: lối vào UC01–UC07. */
export function HomeScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const { currentUser } = useBaseUI();
  const place = useCurrentPlace();
  const [hubs, setHubs] = useState<HubRecommendationView[]>([]);
  const [rental, setRental] = useState<RentalView | null>(null);
  const [reservation, setReservation] = useState<ReservationView | null>(null);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(() => {
    studentApi.hubsAround(place).then(setHubs).catch((e) => baseUI.showError(e));
    studentApi.currentRental().then(setRental).catch(() => undefined);
    studentApi
      .myReservations()
      .then((list) => setReservation(list.find((r) => r.kind === 'VEHICLE' && r.isActive) ?? null))
      .catch(() => undefined);
  }, [place]);

  useFocusEffect(load);
  useSelfRefresh(load);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const hour = campusParts().hour;
  const greeting = hour < 11 ? t('st.greetingMorning') : hour < 18 ? t('st.greetingAfternoon') : t('st.greetingEvening');
  const nearest = hubs.slice(0, 3);
  const firstName = currentUser?.fullName.split(' ').slice(-1)[0] ?? '';

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <Screen>
        <Row>
          <View style={{ flex: 1 }}>
            <T size={13} subtle>{greeting},</T>
            <T size={24} weight="800">{firstName} 👋</T>
            <Row gap={4}>
              <MapPin size={13} color={p.primary} />
              <T size={12.5} muted numberOfLines={1}>{t('st.locationLine', { area: t('app.area'), place: place.source === 'GPS' ? 'GPS' : place.name })}</T>
            </Row>
          </View>
          <Pressable onPress={() => router.push('/account')} style={{ width: 42, height: 42, borderRadius: 14, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Bell size={20} color={p.textMuted} />
          </Pressable>
        </Row>

        {rental && (
          <Card onPress={() => router.push('/trip')} style={{ backgroundColor: p.primary, borderColor: p.primary }}>
            <Row>
              <Timer size={20} color="#fff" />
              <View style={{ flex: 1 }}>
                <T color="#fff" weight="700">{t('st.ongoingTrip')}</T>
                <T color="#ffffffcc" size={13}>{t('st.ongoingTripDesc', { vehicle: rental.vehicle.vehicleId, time: formatDuration((now - new Date(rental.startTime).getTime()) / 1000) })}</T>
              </View>
              <ChevronRight size={20} color="#fff" />
            </Row>
          </Card>
        )}
        {!rental && reservation && new Date(reservation.expiresAt).getTime() > now && (
          <Card onPress={() => router.push('/pickup')} style={{ borderColor: p.primary }}>
            <Row>
              <IconCircle size={40}>
                <VehicleIcon type={reservation.vehicle?.vehicleType} size={20} color={p.primary} />
              </IconCircle>
              <View style={{ flex: 1 }}>
                <T weight="700">{t('st.activeReservation')}</T>
                <T size={13} muted>
                  {t('st.activeReservationDesc', { vehicle: reservation.vehicle?.vehicleId ?? '', hub: reservation.hub.name, time: formatDuration(Math.max(0, (new Date(reservation.expiresAt).getTime() - now) / 1000)) })}
                </T>
              </View>
              <ChevronRight size={20} color={p.textSubtle} />
            </Row>
          </Card>
        )}

        <SectionTitle title={t('st.searchSection')} subtitle={t('st.searchSectionDesc')} />
        <Row gap={10}>
          <QuickTile icon={<Search size={22} color={p.primary} />} label={t('st.searchHub')} onPress={() => router.push({ pathname: '/search', params: { resource: 'PARKING_SLOT' } })} />
          <QuickTile icon={<Bike size={22} color={p.success} />} label={t('st.searchVehicle')} onPress={() => router.push({ pathname: '/search', params: { resource: 'SHARED_VEHICLE' } })} />
        </Row>

        <SectionTitle title={t('st.mapSection')} subtitle={t('st.mapSectionDesc')} right={<T size={13} weight="700" color={p.primaryText} style={{ padding: 4 }}>{t('st.openMap')}</T>} />
        <Pressable onPress={() => router.replace('/trips')}>
          <CampusMap
            height={190}
            me={place}
            pins={nearest.map((r) => ({ id: r.hub.hubId, latitude: r.hub.latitude, longitude: r.hub.longitude, value: String(r.hub.availableVehicles), color: r.hub.availableVehicles > 5 ? p.success : p.warning }))}
          />
        </Pressable>
        <View style={{ gap: 8 }}>
          {nearest.map((r) => (
            <Card key={r.hub.hubId} onPress={() => router.push({ pathname: '/hub/[hubId]', params: { hubId: r.hub.hubId, resource: 'SHARED_VEHICLE' } })} style={{ paddingVertical: 10 }}>
              <Row>
                <View style={{ flex: 1 }}>
                  <T weight="700">{r.hub.name}</T>
                  <T size={12} subtle>{formatDistance(r.distanceMeters)} · {r.hub.locationName}</T>
                </View>
                <Metric value={r.hub.availableVehicles} label={t('st.vehiclesUnit')} color={p.success} />
                <Metric value={r.hub.freeParkingSlots} label={t('st.slotsUnit')} color={p.primary} />
                <Metric value={r.hub.freeChargingPoints} label={t('st.chargersUnit')} color={p.warning} />
              </Row>
            </Card>
          ))}
        </View>

        <SectionTitle title={t('st.reserveSection')} subtitle={t('st.reserveSectionDesc')} />
        <Row gap={10}>
          <QuickTile small icon={<Bike size={22} color={p.primary} />} label={t('st.reserveVehicle')} onPress={() => router.push({ pathname: '/search', params: { resource: 'SHARED_VEHICLE', next: 'reserve' } })} />
          <QuickTile small icon={<SquareParking size={22} color={p.primary} />} label={t('st.reserveParking')} onPress={() => router.push('/reserve/parking')} />
          <QuickTile small icon={<PlugZap size={22} color={p.primary} />} label={t('st.reserveCharging')} onPress={() => router.push('/reserve/charging')} />
        </Row>

        <Card onPress={() => router.push('/pickup')} style={{ backgroundColor: p.text, borderColor: p.text }}>
          <Row>
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}>
              <ScanLine size={24} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <T weight="800" color={p.bg}>{t('st.scanQr')}</T>
              <T size={12.5} color={p.bg} style={{ opacity: 0.75 }}>{t('st.scanQrDesc')}</T>
            </View>
            <Badge label="UC07" tone="primary" dot={false} />
          </Row>
        </Card>
      </Screen>
      <TabBar active="home" />
    </View>
  );
}

function QuickTile({ icon, label, onPress, small }: { icon: React.ReactNode; label: string; onPress: () => void; small?: boolean }) {
  const p = usePalette();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, backgroundColor: p.surface, borderWidth: 1, borderColor: p.border, borderRadius: 18, padding: small ? 12 : 16, gap: 10, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: p.primarySoft, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      <T size={small ? 13 : 15} weight="700">{label}</T>
    </Pressable>
  );
}

function Metric({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 46 }}>
      <T size={17} weight="800" color={color}>{value}</T>
      <T size={10.5} subtle>{label}</T>
    </View>
  );
}
