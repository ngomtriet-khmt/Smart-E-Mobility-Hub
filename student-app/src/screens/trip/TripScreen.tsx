import { formatDuration, formatTime, type HubRecommendationView, type RentalView } from '@ehub/ui-common';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Cpu, Navigation, RotateCcw, Undo2 } from 'lucide-react-native';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { studentApi, type DemoVehicleState } from '../../api/student-api';
import { Badge, Banner, BatteryBar, Btn, Card, Chip, Header, IconCircle, KV, Loading, Row, Screen, SectionTitle, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { baseUI, usePalette, useT } from '../../state/base-ui';
import { VehicleIcon } from '../../components/VehicleIcon';
import { useSelfRefresh } from '../../realtime/socket';

/** S34 – Chuyến đi đang diễn ra: đồng hồ tính giờ, thông tin xe và lối vào Trả xe (UC08). */
export function TripScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const place = useCurrentPlace();
  const params = useLocalSearchParams<{ started?: string; attempts?: string }>();
  const [rental, setRental] = useState<RentalView | null | undefined>(undefined);
  const [now, setNow] = useState(Date.now());
  const [hubs, setHubs] = useState<HubRecommendationView[]>([]);
  // Trạng thái giả lập đọc từ server (không lưu trên điện thoại), để tải lại trang vẫn hiển thị đúng.
  const [sim, setSim] = useState<DemoVehicleState | null>(null);

  const load = useCallback(() => {
    studentApi
      .currentRental()
      .then((r) => {
        setRental(r);
        if (r) studentApi.demoVehicleState(r.vehicle.vehicleId).then(setSim).catch(() => setSim(null));
      })
      .catch((e) => baseUI.showError(e));
    studentApi.hubsAround(place).then(setHubs).catch(() => undefined);
  }, [place]);
  useFocusEffect(load);
  useSelfRefresh(load);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (rental === undefined) {
    return (
      <Screen>
        <Header title={t('tr.title')} onBack={() => router.replace('/home')} />
        <Loading />
      </Screen>
    );
  }

  if (!rental) {
    return (
      <Screen footer={<Btn title={t('bk.goHome')} onPress={() => router.replace('/home')} />}>
        <Header title={t('tr.title')} onBack={() => router.replace('/home')} />
        <Banner tone="neutral" title={t('tr.noTrip')} />
      </Screen>
    );
  }

  const v = rental.vehicle;
  const elapsed = (now - new Date(rental.startTime).getTime()) / 1000;

  // Bộ giả lập IoT: đặt vị trí xe / tiêm lỗi khóa để trình diễn Alt và Exception của UC08.
  const demo = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      setSim(await studentApi.demoVehicleState(v.vehicleId));
      setHubs(await studentApi.hubsAround(place));
    } catch (e) {
      baseUI.showError(e);
    }
  };

  // Các hiệu ứng giả lập đang bật cho xe này.
  const active: string[] = [];
  if (sim?.networkDisconnected) active.push(t('tr.simNetwork'));
  else if (sim?.signalLost) active.push(t('tr.simSignal'));
  if (sim?.lockFaulty) active.push(t('tr.simLockFaulty'));
  else if (sim && sim.lockFailNext > 0) active.push(t('tr.simLockFail', { n: sim.lockFailNext }));
  if (sim?.location?.mode === 'OUTSIDE') active.push(t('tr.simOutside'));
  if (sim?.location?.mode === 'HUB') active.push(t('tr.simAtHub', { hub: sim.location.hubName ?? '' }));
  const actions: { key: string; label: string; desc: string; on: () => Promise<unknown>; icon?: ReactNode }[] = [
    { key: 'normal', label: t('tr.demoNormal'), desc: t('tr.demoNormalDesc'), on: () => studentApi.demoVehicleNormal(v.vehicleId), icon: <RotateCcw size={14} color={p.primary} /> },
    { key: 'outside', label: t('tr.demoOutside'), desc: t('tr.demoOutsideDesc'), on: () => studentApi.demoVehicleLocation(v.vehicleId, 'OUTSIDE') },
    { key: 'lock1', label: t('tr.demoLockFail'), desc: t('tr.demoLockFailDesc'), on: () => studentApi.demoFault(v.smartLockId, 1) },
    { key: 'lock2', label: t('tr.demoLockFail2'), desc: t('tr.demoLockFail2Desc'), on: () => studentApi.demoFault(v.smartLockId, 2) },
    { key: 'signal', label: t('tr.demoNoSignal'), desc: t('tr.demoNoSignalDesc'), on: () => studentApi.demoFault(v.vehicleId) },
  ];

  return (
    <Screen footer={<Btn title={t('tr.return')} icon={<Undo2 size={18} color="#fff" />} onPress={() => router.push({ pathname: '/return', params: { rentalId: rental.rentalId } })} />}>
      <Header title={t('tr.title')} onBack={() => router.replace('/home')} right={<Badge label={t('tr.inUse')} tone="primary" />} />
      {params.started === '1' && (
        <Banner tone="success" title={t('pu.tripTitle')}>
          {Number(params.attempts) > 1 ? t('pu.retried') : t('pu.tripDesc')}
        </Banner>
      )}
      <Card style={{ alignItems: 'center', paddingVertical: 22, backgroundColor: p.primary, borderColor: p.primary }}>
        <T color="#ffffffcc" size={13}>{t('tr.usage')}</T>
        <T color="#fff" size={44} weight="800" monoFont>{formatDuration(elapsed).length === 5 ? `00:${formatDuration(elapsed)}` : formatDuration(elapsed)}</T>
        <T color="#ffffffcc" size={13}>{t('tr.startedAt', { time: formatTime(rental.startTime) })}</T>
      </Card>
      <Card>
        <Row>
          <IconCircle tone="success">
            <VehicleIcon type={v.vehicleType} size={22} color={p.success} />
          </IconCircle>
          <View style={{ flex: 1 }}>
            <T weight="800" monoFont size={17}>{v.vehicleId}</T>
            <T size={12.5} subtle>{t(`vehicleType.${v.vehicleType}`)} · {v.plateNumber}</T>
          </View>
          <BatteryBar level={v.batteryLevel} width={44} />
        </Row>
        <KV label={t('rt.pickupHub')} value={rental.pickupHub.name} />
        <KV label={t('rt.distance')} value={`${rental.distanceKm.toFixed(1)} km`} />
        <KV label={t('pu.estRange')} value={`${v.estimatedRangeKm} km`} />
      </Card>
      <Row gap={6}>
        <Navigation size={14} color={p.textSubtle} />
        <T size={12.5} subtle style={{ flex: 1 }}>{t('tr.returnHint')}</T>
      </Row>

      <SectionTitle title={t('tr.demoPlace')} subtitle={t('tr.demoSubtitle')} right={<Cpu size={18} color={p.textSubtle} />} />
      <Card style={{ gap: 6 }}>
        <T size={12.5} weight="700">{t('tr.simActive')}</T>
        {active.length === 0 ? (
          <Badge label={t('tr.simNone')} tone="success" />
        ) : (
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {active.map((a) => (
              <Badge key={a} label={a} tone="warning" />
            ))}
          </Row>
        )}
      </Card>
      {actions.map((a) => (
        <Row key={a.key} gap={10} style={{ alignItems: 'center' }}>
          <Chip label={a.label} icon={a.icon} active={a.key === 'normal' && active.length === 0} onPress={() => demo(a.on)} />
          <T size={12} subtle style={{ flex: 1 }}>{a.desc}</T>
        </Row>
      ))}
      <T size={12.5} subtle weight="600">{t('tr.demoAtHub')}</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {hubs.map((h) => {
          const full = h.hub.freeParkingSlots <= 0;
          return (
            <Chip
              key={h.hub.hubId}
              label={`${h.hub.name} · ${full ? t('tr.simFull') : h.hub.freeParkingSlots}`}
              active={sim?.location?.mode === 'HUB' && sim.location.hubId === h.hub.hubId}
              onPress={() => demo(() => studentApi.demoVehicleLocation(v.vehicleId, 'HUB', h.hub.hubId))}
            />
          );
        })}
      </Row>
      <T size={11.5} subtle>{t('tr.simHubFullHint')}</T>
      <T size={11.5} subtle>{t('tr.simShared')}</T>
    </Screen>
  );
}
