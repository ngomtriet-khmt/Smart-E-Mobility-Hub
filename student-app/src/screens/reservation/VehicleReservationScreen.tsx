import { ApiError, formatDuration, formatTime, type AllocationView, type HubRecommendationView, type HubView, type VehicleType, type VehicleView } from '@ehub/ui-common';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CircleCheck, Clock, Hourglass, MapPin, Search } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { studentApi } from '../../api/student-api';
import { HubCard } from '../../components/HubCard';
import { Badge, Banner, BatteryBar, Btn, Card, Chip, Header, IconCircle, Input, KV, Loading, ResultHero, Row, Screen, SectionTitle, Steps, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { baseUI, usePalette, useT } from '../../state/base-ui';
import { ReservationStep } from '../../state/flow-states';
import { AllocationFailure } from './shared';
import { VehicleIcon } from '../../components/VehicleIcon';
import { ConfirmActions } from '../../components/ConfirmActions';

/** S08–S13 – Đặt xe dùng chung (UC03 Đặt chỗ, UC04 Đặt xe): chọn Hub → chọn xe → chi tiết → xác nhận → kết quả. */
export function VehicleReservationScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const place = useCurrentPlace();
  const params = useLocalSearchParams<{ hubId?: string; vehicleType?: string }>();
  const [step, setStep] = useState<ReservationStep>(params.hubId ? ReservationStep.SELECT_RESOURCE : ReservationStep.SELECT_HUB);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [hubs, setHubs] = useState<HubRecommendationView[]>([]);
  const [hubId, setHubId] = useState<string | undefined>(params.hubId);
  const [hub, setHub] = useState<HubView | null>(null);
  const [stale, setStale] = useState(false);
  const [vehicles, setVehicles] = useState<VehicleView[] | null>(null);
  const [type, setType] = useState<VehicleType | 'ALL'>((params.vehicleType as VehicleType) || 'ALL');
  const [query, setQuery] = useState('');
  const [vehicle, setVehicle] = useState<VehicleView | null>(null);
  const [result, setResult] = useState<AllocationView | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  // UC03 bước 1–2: kiểm tra điều kiện (chuyến đang mở, đơn còn hiệu lực).
  useEffect(() => {
    studentApi.startReservation('SHARED_VEHICLE').catch((e) => setBlocked(e instanceof ApiError ? e.code : 'ERROR'));
    studentApi.hubsAround(place).then((list) => setHubs(list.filter((h) => h.hub.availableVehicles > 0))).catch(() => undefined);
  }, [place]);

  const loadVehicles = useCallback(() => {
    if (!hubId) return;
    setVehicles(null);
    studentApi
      .bookableVehicles(hubId)
      .then((r) => {
        setHub(r.hub);
        setStale(r.isStale);
        setVehicles(r.vehicles);
      })
      .catch((e) => baseUI.showError(e));
  }, [hubId]);
  useEffect(loadVehicles, [loadVehicles]);

  useEffect(() => {
    if (step !== ReservationStep.SUCCESS) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);

  const list = useMemo(
    () => (vehicles ?? []).filter((v) => (type === 'ALL' || v.vehicleType === type) && (!query || v.vehicleId.toLowerCase().includes(query.toLowerCase()))),
    [vehicles, type, query],
  );

  const submit = async () => {
    if (!hub || !vehicle) return;
    setBusy(true);
    setStep(ReservationStep.SUBMITTING);
    try {
      const res = await studentApi.reserveVehicle(hub.hubId, vehicle.vehicleId);
      setResult(res);
      setStep(res.status === 'SUCCESS' ? ReservationStep.SUCCESS : res.status === 'UNAVAILABLE' ? ReservationStep.UNAVAILABLE : ReservationStep.UNVERIFIED);
    } catch (e) {
      if (e instanceof ApiError) setBlocked(e.code);
      else baseUI.showError(e);
      setStep(ReservationStep.CONFIRM);
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    if (step === ReservationStep.DETAIL) setStep(ReservationStep.SELECT_RESOURCE);
    else if (step === ReservationStep.CONFIRM) setStep(ReservationStep.DETAIL);
    else if (step === ReservationStep.SELECT_RESOURCE && !params.hubId) setStep(ReservationStep.SELECT_HUB);
    else router.back();
  };

  const stepIndex = { SELECT_HUB: 0, SELECT_RESOURCE: 0, DETAIL: 1, CONFIRM: 2, SUBMITTING: 2, SUCCESS: 3, UNAVAILABLE: 3, UNVERIFIED: 3 }[step];
  const steps = [t('rs.stepChoose'), t('rs.stepDetail'), t('rs.stepConfirm'), t('rs.stepDone')];

  if (blocked) {
    return (
      <Screen>
        <Header title={t('bk.title')} onBack={() => router.back()} />
        <Banner tone="warning" title={blocked === 'OPEN_RENTAL_EXISTS' ? t('pu.err.OPEN_RENTAL_EXISTS') : blocked === 'ACTIVE_RESERVATION_EXISTS' ? t('rs.activeExists') : t('common.error')}>
          {blocked === 'OPEN_RENTAL_EXISTS' ? t('pu.errDesc.OPEN_RENTAL_EXISTS') : blocked === 'ACTIVE_RESERVATION_EXISTS' ? t('rs.activeExistsDesc') : ''}
        </Banner>
        <Btn title={blocked === 'OPEN_RENTAL_EXISTS' ? t('pu.goTrip') : t('ac.myReservations')} onPress={() => router.replace(blocked === 'OPEN_RENTAL_EXISTS' ? '/trip' : '/account')} />
        <Btn title={t('bk.goHome')} variant="secondary" onPress={() => router.replace('/home')} />
      </Screen>
    );
  }

  if (step === ReservationStep.SUCCESS && result?.reservation) {
    const r = result.reservation;
    const left = Math.max(0, (new Date(r.expiresAt).getTime() - now) / 1000);
    return (
      <Screen footer={<><Btn title={t('bk.viewOrder')} onPress={() => router.replace('/account')} /><Btn title={t('bk.goHome')} variant="secondary" onPress={() => router.replace('/home')} /></>}>
        <Steps steps={steps} current={3} />
        <ResultHero tone="success" icon={<CircleCheck size={32} color="#fff" />} title={t('bk.successTitle')} subtitle={t('bk.successSub', { v: r.vehicle?.vehicleId ?? '' })} />
        <Card style={{ alignItems: 'center' }}>
          <T size={13} subtle>{t('bk.remaining')}</T>
          <T size={40} weight="800" monoFont color={left < 120 ? p.danger : p.primary}>{formatDuration(left)}</T>
          <T size={12.5} muted center>{t('bk.remainingDesc')}</T>
        </Card>
        <Card>
          <KV label={t('rs.code')} value={r.reservationId} valueMono />
          <KV label={t('bk.vehicleInfo')} value={`${r.vehicle?.vehicleId} · ${t(`vehicleType.${r.vehicle?.vehicleType ?? 'E_BIKE'}`)}`} />
          <KV label={t('bk.pickupPlace')} value={r.hub.name} />
          <KV label={t('rs.holdUntil')} value={formatTime(r.expiresAt)} valueMono />
        </Card>
      </Screen>
    );
  }

  if ((step === ReservationStep.UNAVAILABLE || step === ReservationStep.UNVERIFIED) && result) {
    return (
      <Screen>
        <Header title={t('bk.title')} onBack={() => setStep(ReservationStep.SELECT_RESOURCE)} />
        <AllocationFailure
          kind={step}
          title={step === ReservationStep.UNAVAILABLE ? t('bk.unavailableTitle') : t('bk.unverifiedTitle')}
          message={result.message}
          alternatives={result.alternativeHubs}
          resource="SHARED_VEHICLE"
          onPickHub={(id) => {
            setHubId(id);
            setVehicle(null);
            setStep(ReservationStep.SELECT_RESOURCE);
          }}
          onRetry={() => {
            loadVehicles();
            setStep(step === ReservationStep.UNVERIFIED ? ReservationStep.CONFIRM : ReservationStep.SELECT_RESOURCE);
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        step === ReservationStep.DETAIL ? (
          <Btn title={t('bk.bookThis')} onPress={() => setStep(ReservationStep.CONFIRM)} />
        ) : step === ReservationStep.CONFIRM || step === ReservationStep.SUBMITTING ? (
          <ConfirmActions confirmTitle={t('bk.confirm')} onConfirm={submit} busy={busy} editTitle={t('bk.changeVehicle')} onEdit={() => setStep(ReservationStep.SELECT_RESOURCE)} />
        ) : undefined
      }
    >
      <Header
        title={step === ReservationStep.DETAIL ? t('bk.detailTitle') : step === ReservationStep.CONFIRM || step === ReservationStep.SUBMITTING ? t('bk.confirmTitle') : t('bk.title')}
        subtitle={step === ReservationStep.DETAIL ? t('bk.detailSub') : step === ReservationStep.CONFIRM ? t('bk.confirmSub') : t('bk.subtitle')}
        onBack={back}
      />
      <Steps steps={steps} current={stepIndex} />

      {step === ReservationStep.SELECT_HUB && (
        <View style={{ gap: 10 }}>
          <SectionTitle title={t('st.nearest')} subtitle={t('st.nearestDesc')} />
          {hubs.map((r) => (
            <HubCard
              key={r.hub.hubId}
              rec={r}
              resource="SHARED_VEHICLE"
              onPress={() => {
                setHubId(r.hub.hubId);
                setStep(ReservationStep.SELECT_RESOURCE);
              }}
            />
          ))}
        </View>
      )}

      {step === ReservationStep.SELECT_RESOURCE && (
        <>
          <Input icon={<Search size={18} color={p.textSubtle} />} value={query} onChangeText={setQuery} placeholder={t('bk.searchPh')} autoCapitalize="characters" />
          {hub && (
            <Card>
              <Row>
                <IconCircle size={40}>
                  <MapPin size={20} color={p.primary} />
                </IconCircle>
                <View style={{ flex: 1 }}>
                  <T weight="700">{hub.name}</T>
                  <T size={12.5} subtle>{t('bk.atHub', { hub: hub.locationName, n: vehicles?.length ?? 0 })}</T>
                </View>
                <Btn small variant="ghost" title={t('bk.changeHub')} onPress={() => setStep(ReservationStep.SELECT_HUB)} />
              </Row>
              {stale && <Badge label={t('common.staleData')} tone="warning" />}
            </Card>
          )}
          <Row gap={8}>
            {(['ALL', 'E_BIKE', 'E_MOTORBIKE'] as const).map((v) => (
              <Chip key={v} label={v === 'ALL' ? t('bk.all') : t(`vehicleType.${v}`)} active={type === v} onPress={() => setType(v)} />
            ))}
          </Row>
          <SectionTitle title={t('bk.available')} right={<Badge label={String(list.length)} tone="primary" dot={false} />} />
          {!vehicles ? (
            <Loading />
          ) : list.length === 0 ? (
            <Banner tone="warning" title={t('bk.noVehicles')} />
          ) : (
            <View style={{ gap: 10 }}>
              {list.map((v) => (
                <Card
                  key={v.vehicleId}
                  onPress={() => {
                    setVehicle(v);
                    setStep(ReservationStep.DETAIL);
                  }}
                >
                  <Row>
                    <IconCircle tone={v.vehicleType === 'E_BIKE' ? 'success' : 'primary'}>
                      <VehicleIcon type={v.vehicleType} size={22} color={v.vehicleType === 'E_BIKE' ? p.success : p.primary} />
                    </IconCircle>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Row>
                        <T weight="800" monoFont>{v.vehicleId}</T>
                        <Badge label={t(`vehicleType.${v.vehicleType}`)} tone="neutral" dot={false} />
                      </Row>
                      <T size={12.5} subtle>{t('bk.range', { n: v.estimatedRangeKm })}</T>
                    </View>
                    <BatteryBar level={v.batteryLevel} width={44} />
                  </Row>
                </Card>
              ))}
            </View>
          )}
        </>
      )}

      {step === ReservationStep.DETAIL && vehicle && hub && (
        <>
          <Card style={{ alignItems: 'center', paddingVertical: 20 }}>
            <IconCircle size={76} tone={vehicle.vehicleType === 'E_BIKE' ? 'success' : 'primary'}>
              <VehicleIcon type={vehicle.vehicleType} size={40} color={vehicle.vehicleType === 'E_BIKE' ? p.success : p.primary} />
            </IconCircle>
            <T size={24} weight="800" monoFont>{vehicle.vehicleId}</T>
            <Badge label={t(`vehicleStatus.${vehicle.status}`)} tone="success" />
          </Card>
          <Card>
            <T size={13} subtle>{t('bk.batteryLevel')}</T>
            <BatteryBar level={vehicle.batteryLevel} width={220} />
            <KV label={t('bk.plate')} value={vehicle.plateNumber} valueMono />
            <KV label={t('hubs.col.type')} value={t(`vehicleType.${vehicle.vehicleType}`)} />
            <KV label={t('bk.estRange')} value={`${vehicle.estimatedRangeKm} km`} />
            <KV label={t('bk.maxRange')} value={`${vehicle.maxRangeKm} km`} />
            <KV label={t('bk.lastSignal')} value={formatTime(vehicle.lastTelemetryAt, true)} valueMono />
            <KV label={t('bk.pickupPlace')} value={hub.name} />
          </Card>
        </>
      )}

      {(step === ReservationStep.CONFIRM || step === ReservationStep.SUBMITTING) && vehicle && hub && (
        <>
          <Card>
            <T size={13} subtle>{t('bk.vehicleInfo')}</T>
            <Row>
              <VehicleIcon type={vehicle.vehicleType} size={20} color={p.primary} />
              <T weight="800" monoFont style={{ flex: 1 }}>{vehicle.vehicleId}</T>
              <BatteryBar level={vehicle.batteryLevel} width={44} />
            </Row>
          </Card>
          <Card>
            <T size={13} subtle>{t('bk.pickupPlace')}</T>
            <Row>
              <MapPin size={18} color={p.primary} />
              <View style={{ flex: 1 }}>
                <T weight="700">{hub.name}</T>
                <T size={12.5} subtle>{hub.locationName}</T>
              </View>
            </Row>
          </Card>
          <Card style={{ backgroundColor: p.primarySoft, borderColor: p.primarySoft }}>
            <Row>
              <Hourglass size={20} color={p.primary} />
              <View style={{ flex: 1 }}>
                <T weight="700">{t('bk.holdTime')}: 15 {t('rs.minutes')}</T>
                <T size={12.5} muted>{t('bk.holdDesc', { n: 15 })}</T>
              </View>
            </Row>
          </Card>
          <Row gap={6}>
            <Clock size={14} color={p.textSubtle} />
            <T size={12} subtle>{t('rs.lockNote')}</T>
          </Row>
        </>
      )}
    </Screen>
  );
}
