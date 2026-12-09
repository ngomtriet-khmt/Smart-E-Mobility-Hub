import { formatDate, formatDuration, formatTime, type HubRecommendationView, type RentalView } from '@ehub/ui-common';
import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronRight, History, Timer } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { studentApi } from '../../api/student-api';
import { CampusMap } from '../../components/CampusMap';
import { HubCard } from '../../components/HubCard';
import { TabBar } from '../../components/TabBar';
import { Badge, Card, Chip, Row, Screen, SectionTitle, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { usePalette, useT } from '../../state/base-ui';
import { VehicleIcon } from '../../components/VehicleIcon';

/** Tab "Bản đồ & chuyến đi": bản đồ Hub gần thời gian thực, chuyến đang đi và lịch sử chuyến. */
export function TripsScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const place = useCurrentPlace();
  const [hubs, setHubs] = useState<HubRecommendationView[]>([]);
  const [rental, setRental] = useState<RentalView | null>(null);
  const [history, setHistory] = useState<RentalView[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [layer, setLayer] = useState<'vehicles' | 'slots' | 'chargers'>('vehicles');
  const [now, setNow] = useState(Date.now());

  const load = useCallback(() => {
    studentApi.hubsAround(place).then(setHubs).catch(() => undefined);
    studentApi.currentRental().then(setRental).catch(() => undefined);
    studentApi.history().then(setHistory).catch(() => undefined);
  }, [place]);
  useFocusEffect(load);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const valueOf = (r: HubRecommendationView) => (layer === 'vehicles' ? r.hub.availableVehicles : layer === 'slots' ? r.hub.freeParkingSlots : r.hub.freeChargingPoints);
  const resource = layer === 'vehicles' ? 'SHARED_VEHICLE' : layer === 'slots' ? 'PARKING_SLOT' : 'CHARGING_POINT';
  const sel = hubs.find((h) => h.hub.hubId === selected);

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <Screen>
        <T size={24} weight="800">{t('st.tab.trips')}</T>
        <Row gap={8}>
          <Chip label={t('st.vehiclesUnit')} active={layer === 'vehicles'} onPress={() => setLayer('vehicles')} />
          <Chip label={t('st.slotsUnit')} active={layer === 'slots'} onPress={() => setLayer('slots')} />
          <Chip label={t('st.chargersUnit')} active={layer === 'chargers'} onPress={() => setLayer('chargers')} />
        </Row>
        <CampusMap
          height={300}
          me={place}
          onSelect={setSelected}
          pins={hubs.map((r) => ({ id: r.hub.hubId, latitude: r.hub.latitude, longitude: r.hub.longitude, value: String(valueOf(r)), color: !r.hub.isOnline ? p.textSubtle : valueOf(r) === 0 ? p.danger : valueOf(r) < 5 ? p.warning : p.success, selected: selected === r.hub.hubId }))}
        />
        <T size={11.5} subtle center>{t('sr.mapNote')}</T>
        {sel && <HubCard rec={sel} resource={resource} onPress={() => router.push({ pathname: '/hub/[hubId]', params: { hubId: sel.hub.hubId, resource } })} />}

        {rental && (
          <Card onPress={() => router.push('/trip')} style={{ borderColor: p.primary }}>
            <Row>
              <Timer size={20} color={p.primary} />
              <View style={{ flex: 1 }}>
                <T weight="700">{t('st.ongoingTrip')}</T>
                <T size={13} muted>{t('st.ongoingTripDesc', { vehicle: rental.vehicle.vehicleId, time: formatDuration((now - new Date(rental.startTime).getTime()) / 1000) })}</T>
              </View>
              <ChevronRight size={20} color={p.textSubtle} />
            </Row>
          </Card>
        )}

        <SectionTitle title={t('tr.history')} right={<History size={18} color={p.textSubtle} />} />
        {history.length === 0 ? (
          <T muted>{t('tr.noHistory')}</T>
        ) : (
          history.map((r) => (
            <Card key={r.rentalId} style={{ paddingVertical: 10 }}>
              <Row>
                <VehicleIcon type={r.vehicle.vehicleType} size={18} color={p.primary} />
                <T weight="700" monoFont style={{ flex: 1 }}>{r.vehicle.vehicleId}</T>
                <T size={12} subtle monoFont>{formatDate(r.startTime)}</T>
              </Row>
              <T size={13} muted>
                {r.pickupHub.name} → {r.returnHub?.name ?? '—'}
              </T>
              <Row gap={10}>
                <T size={12.5} subtle monoFont>{formatTime(r.startTime)} – {formatTime(r.endTime)}</T>
                <T size={12.5} subtle>{r.elapsedMinutes}′ · {r.distanceKm.toFixed(1)} km</T>
                <View style={{ flex: 1 }} />
                {r.endedWithLockFailure && <Badge label={t('rt.lockFailTitle')} tone="danger" dot={false} />}
              </Row>
            </Card>
          ))
        )}
      </Screen>
      <TabBar active="trips" />
    </View>
  );
}
