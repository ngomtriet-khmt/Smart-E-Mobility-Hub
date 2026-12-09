import { formatDistance, formatTime, type HubDetailView, type HubRecommendationView, type ResourceType } from '@ehub/ui-common';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bike, MapPin, Navigation, PlugZap, SquareParking } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { studentApi } from '../../api/student-api';
import { CampusMap } from '../../components/CampusMap';
import { HubCard } from '../../components/HubCard';
import { Badge, Banner, Btn, Card, Header, Loading, Row, Screen, SectionTitle, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { distanceMeters } from '@ehub/ui-common';
import { baseUI, usePalette, useT } from '../../state/base-ui';

/** S07 – Chi tiết Hub (UC01 bước 6–7, UC02): tài nguyên còn lại và chuyển sang luồng đặt chỗ phù hợp. */
export function HubDetailScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const place = useCurrentPlace();
  const { hubId, resource = 'SHARED_VEHICLE', vehicleType } = useLocalSearchParams<{ hubId: string; resource?: ResourceType; vehicleType?: string }>();
  const [hub, setHub] = useState<HubDetailView | null>(null);
  const [alternatives, setAlternatives] = useState<HubRecommendationView[]>([]);

  useEffect(() => {
    studentApi.hubDetail(hubId).then(setHub).catch((e) => baseUI.showError(e));
  }, [hubId]);

  const count = hub ? (resource === 'SHARED_VEHICLE' ? hub.availableVehicles : resource === 'PARKING_SLOT' ? hub.freeParkingSlots : hub.freeChargingPoints) : 0;

  useEffect(() => {
    if (hub && count === 0) studentApi.alternatives(hub.hubId, resource).then(setAlternatives).catch(() => undefined);
  }, [hub, count, resource]);

  if (!hub) {
    return (
      <Screen>
        <Header title={t('sr.hubDetail')} onBack={() => router.back()} />
        <Loading />
      </Screen>
    );
  }

  const go = () => {
    const route = resource === 'SHARED_VEHICLE' ? '/reserve/vehicle' : resource === 'PARKING_SLOT' ? '/reserve/parking' : '/reserve/charging';
    router.push({ pathname: route, params: { hubId: hub.hubId, vehicleType: vehicleType ?? '' } });
  };
  const distance = distanceMeters(place.latitude, place.longitude, hub.latitude, hub.longitude);

  return (
    <Screen footer={count > 0 ? <Btn title={t('sr.selectHub')} onPress={go} /> : undefined}>
      <Header title={hub.name} subtitle={t('sr.hubDetail')} onBack={() => router.back()} right={hub.isOnline ? <Badge label={t('sr.active')} tone="success" /> : <Badge label={t('common.offline')} tone="neutral" />} />
      <CampusMap height={200} me={place} pins={[{ id: hub.hubId, latitude: hub.latitude, longitude: hub.longitude, color: p.primary, label: hub.name, selected: true }]} />
      <Card>
        <Row>
          <MapPin size={16} color={p.primary} />
          <T style={{ flex: 1 }} weight="600">{hub.locationName}</T>
          <Row gap={4}>
            <Navigation size={14} color={p.primaryText} />
            <T size={13} weight="700" color={p.primaryText}>{t('sr.distanceTo', { d: formatDistance(distance) })}</T>
          </Row>
        </Row>
        <T size={12} subtle monoFont>{t('sr.updatedAt', { time: formatTime(hub.lastUpdatedAt, true) })}</T>
        {hub.isStale && <Badge label={t('common.staleData')} tone="warning" />}
      </Card>

      <SectionTitle title={t('sr.resources')} />
      <Row gap={10}>
        <Res icon={<Bike size={20} color={p.success} />} value={hub.availableVehicles} label={t('sr.availableVehicles')} active={resource === 'SHARED_VEHICLE'} />
        <Res icon={<SquareParking size={20} color={p.primary} />} value={hub.freeParkingSlots} label={t('sr.freeSlots')} active={resource === 'PARKING_SLOT'} />
        <Res icon={<PlugZap size={20} color={p.warning} />} value={hub.freeChargingPoints} label={t('sr.freeChargers')} active={resource === 'CHARGING_POINT'} />
      </Row>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T muted>{t('vehicleType.E_BIKE')}</T>
          <T weight="700">{hub.availableEBikes}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T muted>{t('vehicleType.E_MOTORBIKE')}</T>
          <T weight="700">{hub.availableEMotorbikes}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T muted>{t('hubs.capacity')}</T>
          <T weight="700">{hub.totalCapacity}</T>
        </Row>
      </Card>

      {count === 0 && (
        <>
          <Banner tone="warning" title={t('sr.depleted')} />
          <View style={{ gap: 10 }}>
            {alternatives.map((r) => (
              <HubCard key={r.hub.hubId} rec={r} resource={resource} onPress={() => router.replace({ pathname: '/hub/[hubId]', params: { hubId: r.hub.hubId, resource } })} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

function Res({ icon, value, label, active }: { icon: React.ReactNode; value: number; label: string; active: boolean }) {
  const p = usePalette();
  return (
    <View style={{ flex: 1, borderRadius: 16, borderWidth: active ? 2 : 1, borderColor: active ? p.primary : p.border, backgroundColor: p.surface, padding: 12, gap: 6 }}>
      {icon}
      <T size={22} weight="800">{value}</T>
      <T size={11.5} subtle>{label}</T>
    </View>
  );
}
