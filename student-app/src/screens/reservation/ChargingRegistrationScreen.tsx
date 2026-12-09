import { formatDate, formatRange, toDateKey, type AllocationView, type HubRecommendationView, type HubView, type PrivateVehicleView } from '@ehub/ui-common';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Clock, Hourglass, MapPin, PlugZap } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { studentApi } from '../../api/student-api';
import { HubCard } from '../../components/HubCard';
import { Badge, Banner, Btn, Card, Chip, Header, IconCircle, KV, Loading, ResultHero, Row, Screen, SectionTitle, Steps, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { baseUI, usePalette, useT } from '../../state/base-ui';
import { ReservationStep } from '../../state/flow-states';
import { AllocationFailure } from './shared';
import { VehicleIcon } from '../../components/VehicleIcon';
import { ConfirmActions } from '../../components/ConfirmActions';

interface Slot {
  start: string;
  end: string;
  freePoints: number;
}

/** S19–S23 – Đăng ký lịch sạc (UC06): chọn Hub có cổng sạc → ngày và khung giờ → xác nhận → chờ phê duyệt (UC16). */
export function ChargingRegistrationScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const place = useCurrentPlace();
  const params = useLocalSearchParams<{ hubId?: string }>();
  const [step, setStep] = useState<ReservationStep>(ReservationStep.SELECT_HUB);
  const [hubs, setHubs] = useState<HubRecommendationView[] | null>(null);
  const [hub, setHub] = useState<HubView | null>(null);
  const [vehicles, setVehicles] = useState<PrivateVehicleView[] | null>(null);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const days = useMemo(() => [0, 1, 2].map((d) => toDateKey(new Date(Date.now() + d * 86_400_000))), []);
  const [date, setDate] = useState(days[0]);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [result, setResult] = useState<AllocationView | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    studentApi
      .hubsAround(place)
      .then((l) => {
        const withChargers = l.filter((r) => r.hub.totalChargingPoints - r.hub.faultyChargingPoints > 0);
        setHubs(withChargers);
        const pre = params.hubId ? withChargers.find((r) => r.hub.hubId === params.hubId) : null;
        if (pre) {
          setHub(pre.hub);
          setStep(ReservationStep.DETAIL);
        }
      })
      .catch((e) => baseUI.showError(e));
    studentApi
      .privateVehicles()
      .then((v) => {
        setVehicles(v);
        setVehicleId(v[0]?.vehicleId ?? null);
      })
      .catch(() => setVehicles([]));
  }, [place, params.hubId]);

  // Bước 4: tải khung giờ còn cổng trống theo ngày.
  useEffect(() => {
    if (!hub || step !== ReservationStep.DETAIL) return;
    setSlots(null);
    setSlot(null);
    studentApi
      .chargingSlots(hub.hubId, date)
      .then((r) => setSlots(r.slots))
      .catch((e) => baseUI.showError(e));
  }, [hub, date, step]);

  const toConfirm = async () => {
    if (!hub || !slot) {
      setErrors([t('cg.noSlot')]);
      return;
    }
    setBusy(true);
    try {
      const v = await studentApi.validateCharging(hub.hubId, date, slot.start, slot.end, vehicleId ?? undefined);
      setErrors(v.errors);
      if (v.valid) setStep(ReservationStep.CONFIRM);
    } catch (e) {
      baseUI.showError(e);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!hub || !slot || !vehicleId) return;
    setBusy(true);
    try {
      const res = await studentApi.registerCharging({ hubId: hub.hubId, privateVehicleId: vehicleId, date, slotStart: slot.start, slotEnd: slot.end });
      setResult(res);
      setStep(res.status === 'SUCCESS' ? ReservationStep.SUCCESS : res.status === 'UNAVAILABLE' ? ReservationStep.UNAVAILABLE : ReservationStep.UNVERIFIED);
    } catch (e) {
      baseUI.showError(e);
    } finally {
      setBusy(false);
    }
  };

  const steps = [t('rs.stepChoose'), t('cg.pickDate'), t('rs.stepConfirm'), t('rs.stepDone')];
  const current = { SELECT_HUB: 0, DETAIL: 1, CONFIRM: 2, SUCCESS: 3, UNAVAILABLE: 3, UNVERIFIED: 3, SELECT_RESOURCE: 1, SUBMITTING: 2 }[step];
  const vehicle = vehicles?.find((v) => v.vehicleId === vehicleId);

  if (vehicles && vehicles.length === 0) {
    return (
      <Screen>
        <Header title={t('cg.title')} onBack={() => router.back()} />
        <Banner tone="warning" title={t('cg.needVehicle')} />
        <Btn title={t('bk.goHome')} variant="secondary" onPress={() => router.replace('/home')} />
      </Screen>
    );
  }

  if (step === ReservationStep.SUCCESS && result?.reservation) {
    const r = result.reservation;
    return (
      <Screen footer={<><Btn title={t('bk.viewOrder')} onPress={() => router.replace('/account')} /><Btn title={t('bk.goHome')} variant="secondary" onPress={() => router.replace('/home')} /></>}>
        <Steps steps={steps} current={3} />
        <ResultHero tone="warning" icon={<Hourglass size={30} color="#fff" />} title={t('cg.successTitle')} subtitle={t('cg.successSub')} />
        <Card>
          <KV label={t('rs.code')} value={r.reservationId} valueMono />
          <KV label="Hub" value={r.hub.name} />
          <KV label={t('cg.day')} value={formatDate(r.requestedDate ?? date)} valueMono />
          <KV label={t('cg.slots')} value={r.timeSlot ? formatRange(r.timeSlot.start, r.timeSlot.end) : '—'} valueMono />
          <KV label={t('pk.vehicle')} value={r.privateVehicle ? `${r.privateVehicle.plateNumber} · ${r.privateVehicle.modelName}` : '—'} />
          <KV label={t('common.status')} value={<Badge label={t(`reservationStatus.${r.status}`)} tone="warning" />} />
        </Card>
        <Banner tone="primary">{t('cg.successDesc')}</Banner>
      </Screen>
    );
  }

  if ((step === ReservationStep.UNAVAILABLE || step === ReservationStep.UNVERIFIED) && result) {
    return (
      <Screen>
        <Header title={t('cg.title')} onBack={() => setStep(ReservationStep.DETAIL)} />
        <AllocationFailure
          kind={step}
          title={step === ReservationStep.UNAVAILABLE ? t('cg.fullTitle') : t('cg.unverifiedTitle')}
          message={result.message}
          alternatives={result.alternativeHubs}
          resource="CHARGING_POINT"
          onPickHub={(id) => {
            const rec = result.alternativeHubs.find((h) => h.hub.hubId === id) ?? hubs?.find((h) => h.hub.hubId === id);
            if (rec) setHub(rec.hub);
            setStep(ReservationStep.DETAIL);
          }}
          onRetry={() => setStep(step === ReservationStep.UNVERIFIED ? ReservationStep.CONFIRM : ReservationStep.DETAIL)}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        step === ReservationStep.DETAIL ? (
          <Btn title={t('common.continue')} onPress={toConfirm} loading={busy} disabled={!slot || !vehicleId} />
        ) : step === ReservationStep.CONFIRM ? (
          <ConfirmActions confirmTitle={t('cg.confirm')} onConfirm={submit} busy={busy} editTitle={t('rs.edit')} onEdit={() => setStep(ReservationStep.DETAIL)} />
        ) : undefined
      }
    >
      <Header
        title={step === ReservationStep.SELECT_HUB ? t('cg.title') : step === ReservationStep.DETAIL ? t('cg.detailTitle') : t('cg.confirmTitle')}
        subtitle={step === ReservationStep.SELECT_HUB ? t('cg.subtitle') : step === ReservationStep.DETAIL ? t('cg.detailSub') : hub?.name}
        onBack={() => (step === ReservationStep.CONFIRM ? setStep(ReservationStep.DETAIL) : step === ReservationStep.DETAIL ? setStep(ReservationStep.SELECT_HUB) : router.back())}
      />
      <Steps steps={steps} current={current} />

      {step === ReservationStep.SELECT_HUB && (
        <>
          <SectionTitle title={t('cg.hubsWithChargers')} subtitle={t('st.nearestDesc')} />
          {!hubs ? (
            <Loading />
          ) : (
            hubs.map((r) => (
              <HubCard
                key={r.hub.hubId}
                rec={r}
                resource="CHARGING_POINT"
                onPress={() => {
                  setHub(r.hub);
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
              <IconCircle size={40} tone="warning">
                <PlugZap size={20} color={p.warning} />
              </IconCircle>
              <View style={{ flex: 1 }}>
                <T weight="700">{hub.name}</T>
                <T size={12.5} subtle>{t('cg.chargerLine', { free: hub.freeChargingPoints, total: hub.totalChargingPoints })}</T>
              </View>
              <Badge label={t('cg.canRegister')} tone="success" />
            </Row>
          </Card>
          <SectionTitle title={t('pk.vehicle')} />
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {(vehicles ?? []).map((v) => (
              <Chip key={v.vehicleId} label={`${v.plateNumber} · ${v.batteryLevel}%`} icon={<VehicleIcon type={v.vehicleType} size={15} color={vehicleId === v.vehicleId ? p.primary : p.textSubtle} />} active={vehicleId === v.vehicleId} onPress={() => setVehicleId(v.vehicleId)} />
            ))}
          </Row>
          <SectionTitle title={t('cg.pickDate')} />
          <Row gap={8}>
            {days.map((d, i) => (
              <Chip key={d} label={i === 0 ? t('rs.today') : i === 1 ? t('rs.tomorrow') : formatDate(d).slice(0, 5)} active={date === d} onPress={() => setDate(d)} />
            ))}
          </Row>
          <SectionTitle title={t('cg.slots')} />
          {!slots ? (
            <Loading />
          ) : slots.length === 0 ? (
            <Banner tone="warning" title={t('cg.noSlots')} />
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {slots.map((s) => {
                const active = slot?.start === s.start;
                const full = s.freePoints <= 0;
                return (
                  <Card key={s.start} onPress={full ? undefined : () => setSlot(s)} selected={active} style={{ width: '48%', padding: 10, gap: 2, opacity: full ? 0.45 : 1 }}>
                    <Row gap={6}>
                      <Clock size={14} color={active ? p.primary : p.textSubtle} />
                      <T weight="700" monoFont size={14}>{formatRange(s.start, s.end)}</T>
                    </Row>
                    <T size={11.5} color={full ? p.dangerText : p.successText}>{full ? t('cg.fullTitle') : t('cg.slotFree', { n: s.freePoints })}</T>
                  </Card>
                );
              })}
            </View>
          )}
          {errors.length > 0 && <Banner tone="danger" title={errors.join(' ')} />}
          <T size={12} subtle>{t('cg.assignNote')}</T>
        </>
      )}

      {step === ReservationStep.CONFIRM && hub && slot && (
        <Card>
          <Row>
            <MapPin size={18} color={p.primary} />
            <T weight="700" style={{ flex: 1 }}>{hub.name}</T>
          </Row>
          <KV label={t('cg.day')} value={formatDate(date)} valueMono />
          <KV label={t('cg.slots')} value={formatRange(slot.start, slot.end)} valueMono />
          <KV label={t('pk.vehicle')} value={vehicle ? `${vehicle.plateNumber} · ${vehicle.modelName}` : '—'} />
          <KV label={t('common.status')} value={<Badge label={t('reservationStatus.PENDING_APPROVAL')} tone="warning" />} />
          <T size={12} subtle>{t('cg.assignNote')}</T>
        </Card>
      )}
    </Screen>
  );
}
