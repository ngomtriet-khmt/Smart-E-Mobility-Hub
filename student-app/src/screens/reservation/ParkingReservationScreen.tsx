import { campusParts, combineDateTime, formatDate, formatTime, toDateKey, type AllocationView, type HubRecommendationView, type HubView, type PrivateVehicleView } from '@ehub/ui-common';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CircleCheck, MapPin, SquareParking } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { studentApi } from '../../api/student-api';
import { HubCard } from '../../components/HubCard';
import { Banner, Btn, Card, Chip, Header, IconCircle, KV, Loading, ResultHero, Row, Screen, SectionTitle, Steps, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { baseUI, usePalette, useT } from '../../state/base-ui';
import { ReservationStep } from '../../state/flow-states';
import { AllocationFailure } from './shared';
import { VehicleIcon } from '../../components/VehicleIcon';
import { ConfirmActions } from '../../components/ConfirmActions';

/** Các mốc giờ đến dự kiến (30 phút một mốc) trong ngày đã chọn. */
function arrivalOptions(dateKey: string): string[] {
  const today = toDateKey(new Date()) === dateKey;
  const now = campusParts();
  const out: string[] = [];
  for (let h = 6; h <= 22; h++) {
    for (const m of [0, 30]) {
      if (today && (h < now.hour || (h === now.hour && m <= now.minute))) continue;
      // Ngày mai: chỉ tới mốc 24 giờ kể từ bây giờ (đặt chỗ trước tối đa 24 giờ).
      if (!today && (h > now.hour || (h === now.hour && m > now.minute))) continue;
      out.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  }
  return out;
}

/** S14–S18 – Đặt chỗ đỗ (UC05): chọn Hub còn chỗ → giờ đến dự kiến → xác nhận → kết quả. */
export function ParkingReservationScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const place = useCurrentPlace();
  const params = useLocalSearchParams<{ hubId?: string }>();
  const [step, setStep] = useState<ReservationStep>(params.hubId ? ReservationStep.DETAIL : ReservationStep.SELECT_HUB);
  const [hubs, setHubs] = useState<HubRecommendationView[] | null>(null);
  const [hub, setHub] = useState<HubView | null>(null);
  const [vehicles, setVehicles] = useState<PrivateVehicleView[]>([]);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const days = useMemo(() => [0, 1].map((d) => toDateKey(new Date(Date.now() + d * 86_400_000))), []);
  const [date, setDate] = useState(days[0]);
  const [time, setTime] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [result, setResult] = useState<AllocationView | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    studentApi.hubsAround(place).then((l) => setHubs(l.filter((r) => r.hub.freeParkingSlots > 0 || r.hub.hubId === params.hubId))).catch((e) => baseUI.showError(e));
    studentApi
      .privateVehicles()
      .then((v) => {
        setVehicles(v);
        setVehicleId(v[0]?.vehicleId ?? null);
      })
      .catch(() => undefined);
  }, [place, params.hubId]);

  useEffect(() => {
    if (params.hubId && !hub) studentApi.hubDetail(params.hubId).then(setHub).catch(() => undefined);
  }, [params.hubId, hub]);

  const times = arrivalOptions(date);
  const arrivalIso = time ? combineDateTime(date, time) : null;

  // Bước 5–6: kiểm tra giờ đến hợp lệ trước khi sang xác nhận (Alt 1: giờ không hợp lệ).
  const toConfirm = async () => {
    if (!hub || !arrivalIso) {
      setErrors([t('pk.invalidArrival')]);
      return;
    }
    setBusy(true);
    try {
      const v = await studentApi.validateParking(hub.hubId, arrivalIso);
      setErrors(v.errors);
      if (v.valid) setStep(ReservationStep.CONFIRM);
    } catch (e) {
      baseUI.showError(e);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!hub || !arrivalIso) return;
    setBusy(true);
    try {
      const res = await studentApi.reserveParking(hub.hubId, arrivalIso, vehicleId ?? undefined);
      setResult(res);
      setStep(res.status === 'SUCCESS' ? ReservationStep.SUCCESS : res.status === 'UNAVAILABLE' ? ReservationStep.UNAVAILABLE : ReservationStep.UNVERIFIED);
    } catch (e) {
      baseUI.showError(e);
    } finally {
      setBusy(false);
    }
  };

  const steps = [t('rs.stepChoose'), t('pk.arrival'), t('rs.stepConfirm'), t('rs.stepDone')];
  const current = { SELECT_HUB: 0, DETAIL: 1, CONFIRM: 2, SUCCESS: 3, UNAVAILABLE: 3, UNVERIFIED: 3, SELECT_RESOURCE: 1, SUBMITTING: 2 }[step];
  const vehicleLabel = vehicles.find((v) => v.vehicleId === vehicleId);

  if (step === ReservationStep.SUCCESS && result?.reservation) {
    const r = result.reservation;
    return (
      <Screen footer={<><Btn title={t('bk.viewOrder')} onPress={() => router.replace('/account')} /><Btn title={t('bk.goHome')} variant="secondary" onPress={() => router.replace('/home')} /></>}>
        <Steps steps={steps} current={3} />
        <ResultHero tone="success" icon={<CircleCheck size={32} color="#fff" />} title={t('pk.successTitle')} subtitle={t('pk.successSub', { slot: r.slotCode ?? '—', hub: r.hub.name })} />
        <Card>
          <KV label={t('rs.code')} value={r.reservationId} valueMono />
          <KV label={t('pk.arrival')} value={`${formatTime(r.arrivalTime ?? r.createdAt)} · ${formatDate(r.arrivalTime ?? r.createdAt)}`} valueMono />
          <KV label={t('rs.slot')} value={r.slotCode ?? '—'} valueMono />
          <KV label={t('pk.vehicle')} value={r.privateVehicle ? `${r.privateVehicle.plateNumber} · ${r.privateVehicle.modelName}` : t('pk.noVehicle')} />
          <KV label={t('rs.holdUntil')} value={formatTime(r.expiresAt)} valueMono />
        </Card>
        <Banner tone="primary">{t('pk.holdNote', { n: 15 })}</Banner>
      </Screen>
    );
  }

  if ((step === ReservationStep.UNAVAILABLE || step === ReservationStep.UNVERIFIED) && result) {
    return (
      <Screen>
        <Header title={t('pk.title')} onBack={() => setStep(ReservationStep.DETAIL)} />
        <AllocationFailure
          kind={step}
          title={step === ReservationStep.UNVERIFIED ? t('pk.unverifiedTitle') : result.alternativeHubs.length > 0 ? t('pk.fullTitle') : t('pk.notCreatedTitle')}
          message={result.message}
          alternatives={result.alternativeHubs}
          resource="PARKING_SLOT"
          onPickHub={(id) => {
            const rec = hubs?.find((h) => h.hub.hubId === id) ?? result.alternativeHubs.find((h) => h.hub.hubId === id);
            if (rec) setHub(rec.hub);
            setStep(ReservationStep.DETAIL);
          }}
          onRetry={() => setStep(step === ReservationStep.UNVERIFIED ? ReservationStep.CONFIRM : ReservationStep.SELECT_HUB)}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        step === ReservationStep.DETAIL ? (
          <Btn title={t('common.continue')} onPress={toConfirm} loading={busy} disabled={!time} />
        ) : step === ReservationStep.CONFIRM ? (
          <ConfirmActions confirmTitle={t('pk.confirm')} onConfirm={submit} busy={busy} editTitle={t('rs.edit')} onEdit={() => setStep(ReservationStep.DETAIL)} />
        ) : undefined
      }
    >
      <Header
        title={step === ReservationStep.SELECT_HUB ? t('pk.title') : step === ReservationStep.DETAIL ? t('pk.detailTitle') : t('pk.confirmTitle')}
        subtitle={step === ReservationStep.SELECT_HUB ? t('pk.subtitle') : step === ReservationStep.DETAIL ? t('pk.detailSub') : hub?.name}
        onBack={() => (step === ReservationStep.CONFIRM ? setStep(ReservationStep.DETAIL) : step === ReservationStep.DETAIL && !params.hubId ? setStep(ReservationStep.SELECT_HUB) : router.back())}
      />
      <Steps steps={steps} current={current} />

      {step === ReservationStep.SELECT_HUB && (
        <>
          <SectionTitle title={t('pk.hubsWithSlots')} subtitle={t('st.nearestDesc')} />
          {!hubs ? (
            <Loading />
          ) : (
            hubs.map((r) => (
              <HubCard
                key={r.hub.hubId}
                rec={r}
                resource="PARKING_SLOT"
                onPress={() => {
                  setHub(r.hub);
                  setTime(null);
                  setErrors([]);
                  setStep(ReservationStep.DETAIL);
                }}
              />
            ))
          )}
        </>
      )}

      {step === ReservationStep.DETAIL && hub && (
        <>
          <Card>
            <Row>
              <IconCircle size={40}>
                <SquareParking size={20} color={p.primary} />
              </IconCircle>
              <View style={{ flex: 1 }}>
                <T weight="700">{hub.name}</T>
                <T size={12.5} subtle>{hub.locationName}</T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T size={20} weight="800" color={p.primary}>{hub.freeParkingSlots}</T>
                <T size={11} subtle>{t('sr.freeSlots')}</T>
              </View>
            </Row>
          </Card>
          <SectionTitle title={t('pk.arrival')} />
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {days.map((d, i) => (
              <Chip key={d} label={i === 0 ? t('rs.today') : i === 1 ? t('rs.tomorrow') : formatDate(d).slice(0, 5)} active={date === d} onPress={() => { setDate(d); setTime(null); setErrors([]); }} />
            ))}
          </Row>
          {times.length === 0 && <T size={12.5} subtle>{t('pk.noTimes')}</T>}
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {times.map((tm) => (
              <Chip key={tm} label={tm} active={time === tm} onPress={() => { setTime(tm); setErrors([]); }} />
            ))}
          </Row>
          {errors.length > 0 && <Banner tone="danger" title={t('pk.invalidArrival')}>{errors.join(' ')}</Banner>}
          <SectionTitle title={t('pk.vehicle')} />
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {vehicles.map((v) => (
              <Chip key={v.vehicleId} label={`${v.plateNumber}`} icon={<VehicleIcon type={v.vehicleType} size={15} color={vehicleId === v.vehicleId ? p.primary : p.textSubtle} />} active={vehicleId === v.vehicleId} onPress={() => setVehicleId(v.vehicleId)} />
            ))}
            <Chip label={t('pk.noVehicle')} active={vehicleId === null} onPress={() => setVehicleId(null)} />
          </Row>
          <Banner tone="primary">{t('pk.holdNote', { n: 15 })}</Banner>
        </>
      )}

      {step === ReservationStep.CONFIRM && hub && arrivalIso && (
        <Card>
          <Row>
            <MapPin size={18} color={p.primary} />
            <T weight="700" style={{ flex: 1 }}>{hub.name}</T>
          </Row>
          <KV label={t('pk.arrival')} value={`${time} · ${formatDate(arrivalIso)}`} valueMono />
          <KV label={t('pk.vehicle')} value={vehicleLabel ? `${vehicleLabel.plateNumber} · ${vehicleLabel.modelName}` : t('pk.noVehicle')} />
          <KV label={t('pk.holdTime')} value={t('pk.holdValue', { n: 15 })} />
        </Card>
      )}
    </Screen>
  );
}
