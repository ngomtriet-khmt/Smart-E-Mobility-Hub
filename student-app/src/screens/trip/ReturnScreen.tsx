import { ApiError, formatDistance, formatTime, type HubRecommendationView, type HubView, type RentalView, type TripSummaryView } from '@ehub/ui-common';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CircleAlert, CircleCheck, Lock, MapPin, SquareParking, Timer, TriangleAlert, WifiOff, Wrench } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Switch, View } from 'react-native';
import { studentApi } from '../../api/student-api';
import { Badge, Banner, Btn, Card, Header, Input, KV, ResultHero, Row, Screen, SectionTitle, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { baseUI, usePalette, useT } from '../../state/base-ui';
import { ReturnStep } from '../../state/flow-states';

interface CheckResult {
  rental: RentalView;
  hub: HubView;
  batteryLevel: number;
}
interface ReturnResult {
  summary: TripSummaryView;
  rental: RentalView;
  lockFailed: boolean;
  finalStatus: string;
  queuedForCharging: boolean;
  hubAfter: HubView;
}

/** S35–S44 – Trả xe (UC08): kiểm tra IoT → xác nhận → khóa (thử lại) → tổng kết, cùng Alt 1–2 và Exception 1–5. */
export function ReturnScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const place = useCurrentPlace();
  const { rentalId } = useLocalSearchParams<{ rentalId: string }>();
  const [step, setStep] = useState<ReturnStep>(ReturnStep.CHECKING);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [alternatives, setAlternatives] = useState<{ hubId: string; distanceMeters: number }[]>([]);
  const [fullHub, setFullHub] = useState<string | null>(null);
  const [hubs, setHubs] = useState<HubRecommendationView[]>([]);
  const [damaged, setDamaged] = useState(false);
  const [damageText, setDamageText] = useState('');
  const [damageError, setDamageError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(1);
  const [result, setResult] = useState<ReturnResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    studentApi.hubsAround(place).then(setHubs).catch(() => undefined);
  }, [place]);

  const hubName = (id: string) => hubs.find((h) => h.hub.hubId === id)?.hub.name ?? id;

  // Bước 2–6: đọc vị trí, pin, tình trạng qua IoT; xác định Hub trả và kiểm tra chỗ trống.
  const runCheck = async () => {
    setStep(ReturnStep.CHECKING);
    try {
      const [res] = await Promise.all([studentApi.returnCheck(rentalId), new Promise((r) => setTimeout(r, 900))]);
      setCheck(res);
      setStep(ReturnStep.CONFIRM);
    } catch (e) {
      if (!(e instanceof ApiError)) return baseUI.showError(e);
      // Chuyến đi đã kết thúc hoặc không tồn tại (ví dụ trả từ thiết bị khác): không phải lỗi IoT.
      if (e.code !== 'IOT_NO_RESPONSE' && e.code !== 'OUTSIDE_HUB' && e.code !== 'HUB_FULL') {
        baseUI.showError(e);
        router.replace('/home');
        return;
      }
      const d = (e.details ?? {}) as { alternatives?: { hubId: string; distanceMeters: number }[]; hubId?: string };
      setErrorMessage(e.message);
      setAlternatives(d.alternatives ?? []);
      setFullHub(d.hubId ?? null);
      setStep(e.code === 'IOT_NO_RESPONSE' ? ReturnStep.IOT_ERROR : e.code === 'OUTSIDE_HUB' ? ReturnStep.OUTSIDE_HUB : ReturnStep.HUB_FULL);
    }
  };

  useEffect(() => {
    void runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rentalId]);

  // Bước 7–12: xác nhận → khóa xe; lần 1 lỗi → Alt 2 đặt lại xe; lần 2 lỗi → Exception 5.
  const confirm = async () => {
    if (!check) return;
    if (damaged && damageText.trim().length < 5) {
      setDamageError(t('rt.damageRequired'));
      return;
    }
    setDamageError(null);
    setStep(ReturnStep.LOCKING);
    try {
      const [res] = await Promise.all([
        studentApi.confirmReturn(rentalId, { returnHubId: check.hub.hubId, isDamaged: damaged, damageDescription: damaged ? damageText.trim() : undefined }),
        new Promise((r) => setTimeout(r, 900)),
      ]);
      setResult(res);
      setStep(res.lockFailed ? ReturnStep.LOCK_FAILED : ReturnStep.SUCCESS);
    } catch (e) {
      if (!(e instanceof ApiError)) {
        baseUI.showError(e);
        setStep(ReturnStep.CONFIRM);
        return;
      }
      const d = (e.details ?? {}) as { attempt?: number; alternatives?: string[] };
      if (e.code === 'LOCK_FAILED_RETRY') {
        setAttempt((d.attempt ?? 1) + 1);
        setStep(ReturnStep.LOCK_RETRY);
      } else if (e.code === 'HUB_FULL') {
        setErrorMessage(e.message);
        setFullHub(check.hub.hubId);
        setAlternatives((d.alternatives ?? []).map((id) => ({ hubId: id, distanceMeters: 0 })));
        setStep(ReturnStep.HUB_FULL);
      } else if (e.code === 'VALIDATION_FAILED') {
        setDamageError(e.message);
        setStep(ReturnStep.CONFIRM);
      } else if (e.code === 'RENTAL_ALREADY_ENDED' || e.code === 'NOT_FOUND') {
        baseUI.showError(e);
        router.replace('/home');
      } else {
        baseUI.showError(e);
        setStep(ReturnStep.CONFIRM);
      }
    }
  };

  const AltList = () => (
    <View style={{ gap: 8 }}>
      {alternatives.map((a) => (
        <Card key={a.hubId} style={{ paddingVertical: 10 }}>
          <Row>
            <SquareParking size={18} color={p.primary} />
            <T weight="700" style={{ flex: 1 }}>{hubName(a.hubId)}</T>
            {a.distanceMeters > 0 && <T size={13} subtle>{formatDistance(a.distanceMeters)}</T>}
            <Badge label={`${hubs.find((h) => h.hub.hubId === a.hubId)?.hub.freeParkingSlots ?? '–'} ${t('st.slotsUnit')}`} tone="success" dot={false} />
          </Row>
        </Card>
      ))}
    </View>
  );

  if (step === ReturnStep.CHECKING || step === ReturnStep.LOCKING) {
    const locking = step === ReturnStep.LOCKING;
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: 14, paddingTop: 50 }}>
          <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: p.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={p.primary} />
          </View>
          <T size={22} weight="800">{locking ? t('rt.locking') : t('rt.checking')}</T>
          <T muted center>{locking ? t('rt.lockingDesc', { lock: check?.rental.vehicle.smartLockId ?? '' }) : t('rt.checkingDesc')}</T>
          <Badge label={locking ? t('rt.sending', { n: attempt }) : t('rt.notEnded')} tone="primary" dot={false} />
        </View>
        {!locking && (
          <Card>
            <T weight="700">{t('rt.conditions')}</T>
            {[t('rt.c1'), t('rt.c2'), t('rt.c3')].map((c) => (
              <Row key={c}>
                <ActivityIndicator size="small" color={p.primary} />
                <T size={14} muted>{c}</T>
              </Row>
            ))}
            <T size={12} subtle>{t('rt.notEndedDesc')}</T>
          </Card>
        )}
      </Screen>
    );
  }

  if (step === ReturnStep.SUCCESS && result) {
    const s = result.summary;
    return (
      <Screen footer={<><Btn title={t('rt.viewHistory')} onPress={() => router.replace('/trips')} /><Btn title={t('bk.goHome')} variant="secondary" onPress={() => router.replace('/home')} /></>}>
        <ResultHero tone="success" icon={<CircleCheck size={32} color="#fff" />} title={t('rt.successTitle')} subtitle={t('rt.successSub')} />
        <Badge label={t('rt.lockedEnded')} tone="success" />
        <Row gap={10}>
          <Stat label={t('rt.timeUsed')} value={`${s.durationMinutes}′`} />
          <Stat label={t('rt.distance')} value={`${s.distanceKm.toFixed(1)} km`} />
          <Stat label={t('rt.batteryLeft')} value={`${Math.round(s.remainingBatteryPct)}%`} />
        </Row>
        <Card>
          <KV label={t('rt.pickupHub')} value={s.pickupHubName} />
          <KV label={t('rt.returnHub')} value={s.returnHubName} />
          <KV label={t('rt.start')} value={formatTime(result.rental.startTime)} valueMono />
          <KV label={t('rt.end')} value={formatTime(result.rental.endTime)} valueMono />
          <KV label={t('rt.assignedTo')} value={<Badge label={t(`vehicleStatus.${result.finalStatus}`)} tone={result.finalStatus === 'AVAILABLE' ? 'success' : 'warning'} />} />
        </Card>
        {result.finalStatus === 'NEEDS_CHARGING' && <Banner tone="warning">{t('rt.needsCharging')}</Banner>}
        {result.finalStatus === 'NEEDS_INSPECTION' && <Banner tone="warning">{t('rt.inspection')}</Banner>}
        <Card>
          <T weight="700">{t('rt.hubUpdated')}</T>
          <KV label={t('rt.availableNow')} value={String(result.hubAfter.availableVehicles)} />
          <KV label={t('rt.freeNow')} value={String(result.hubAfter.freeParkingSlots)} />
        </Card>
        <T size={12} subtle center>{t('rt.savedHistory')}</T>
      </Screen>
    );
  }

  if (step === ReturnStep.LOCK_FAILED && result) {
    return (
      <Screen footer={<Btn title={t('bk.goHome')} onPress={() => router.replace('/home')} />}>
        <ResultHero tone="danger" icon={<Lock size={30} color="#fff" />} title={t('rt.lockFailTitle')} subtitle={t('rt.lockFailDesc', { time: formatTime(result.rental.endTime) })} />
        <Card>
          <KV label={t('rt.timeUsed')} value={`${result.summary.durationMinutes}′`} />
          <KV label={t('rt.returnHub')} value={result.summary.returnHubName} />
          <KV label={t('rt.assignedTo')} value={<Badge label={t(`vehicleStatus.${result.finalStatus}`)} tone="danger" />} />
        </Card>
      </Screen>
    );
  }

  if (step === ReturnStep.LOCK_RETRY) {
    return (
      <Screen footer={<Btn title={t('rt.lockAgain')} icon={<Lock size={18} color="#fff" />} onPress={confirm} />}>
        <ResultHero tone="warning" icon={<TriangleAlert size={30} color="#fff" />} title={t('rt.lockRetryTitle')} subtitle={t('rt.lockRetryDesc', { n: attempt })} />
        <Banner tone="primary" title={t('rt.timeTicking')}>{t('rt.timeTickingDesc')}</Banner>
      </Screen>
    );
  }

  if (step === ReturnStep.HUB_FULL || step === ReturnStep.OUTSIDE_HUB || step === ReturnStep.IOT_ERROR) {
    const title = step === ReturnStep.HUB_FULL ? t('rt.fullTitle') : step === ReturnStep.OUTSIDE_HUB ? t('rt.outsideTitle') : t('rt.iotTitle');
    const desc = step === ReturnStep.HUB_FULL ? t('rt.fullDesc', { hub: fullHub ? hubName(fullHub) : '' }) : step === ReturnStep.OUTSIDE_HUB ? t('rt.outsideDesc') : t('rt.iotDesc');
    return (
      <Screen footer={<><Btn title={t('common.retry')} onPress={runCheck} /><Btn title={t('rt.backToTrip')} variant="secondary" onPress={() => router.back()} /></>}>
        <Header title={t('tr.return')} onBack={() => router.back()} />
        <ResultHero tone={step === ReturnStep.IOT_ERROR ? 'danger' : 'warning'} icon={step === ReturnStep.IOT_ERROR ? <WifiOff size={28} color="#fff" /> : step === ReturnStep.HUB_FULL ? <SquareParking size={28} color="#fff" /> : <MapPin size={28} color="#fff" />} title={title} subtitle={desc} />
        {errorMessage && step !== ReturnStep.IOT_ERROR ? <T size={12.5} subtle center>{errorMessage}</T> : null}
        {step === ReturnStep.IOT_ERROR && (
          <Card style={{ gap: 6 }}>
            <T weight="700">{t('rt.iotWhatNow')}</T>
            <T size={13} muted>{t('rt.iotStep1')}</T>
            <T size={13} muted>{t('rt.iotStep2')}</T>
            <T size={13} muted>{t('rt.iotStep3')}</T>
          </Card>
        )}
        <Banner tone="primary" title={t('rt.timeTicking')}>{t('rt.stillOpenDesc')}</Banner>
        {alternatives.length > 0 && (
          <>
            <SectionTitle title={t('rs.alternatives')} subtitle="AUTO-04" />
            <AltList />
          </>
        )}
      </Screen>
    );
  }

  // CONFIRM
  if (!check) return null;
  const otherHub = check.hub.hubId !== check.rental.pickupHub.hubId;
  return (
    <Screen footer={<><Btn title={t('rt.confirm')} icon={<Lock size={18} color="#fff" />} onPress={confirm} /><Btn title={t('rt.continueTrip')} variant="secondary" onPress={() => router.back()} /></>}>
      <Header title={t('rt.confirmTitle')} subtitle={t('rt.confirmSub')} onBack={() => router.back()} />
      <Card>
        <Row>
          <MapPin size={20} color={p.primary} />
          <View style={{ flex: 1 }}>
            <T weight="800" size={17}>{check.hub.name}</T>
            <T size={12.5} subtle>{check.hub.locationName}</T>
          </View>
        </Row>
        <Badge label={t('rt.inRange', { n: check.hub.freeParkingSlots })} tone="success" />
      </Card>
      {otherHub && <Banner tone="primary">{t('rt.otherHubNote')} ({t('rt.pickupHub')}: {check.rental.pickupHub.name})</Banner>}
      <Row gap={10}>
        <Stat label={t('rt.duration')} value={`${check.rental.elapsedMinutes}′`} icon={<Timer size={16} color={p.primary} />} />
        <Stat label={t('rt.distance')} value={`${check.rental.distanceKm.toFixed(1)} km`} />
        <Stat label={t('rt.batteryLeft')} value={`${check.batteryLevel}%`} />
      </Row>
      <Banner tone="warning" title={t('rt.timeTicking')}>{t('rt.timeTickingDesc')}</Banner>
      <Card>
        <Pressable onPress={() => setDamaged((d) => !d)}>
          <Row>
            <Wrench size={18} color={damaged ? p.danger : p.textSubtle} />
            <T weight="700" style={{ flex: 1 }}>{t('rt.reportDamage')}</T>
            <Switch value={damaged} onValueChange={setDamaged} trackColor={{ true: p.danger, false: p.border }} />
          </Row>
        </Pressable>
        {damaged && (
          <>
            <Input value={damageText} onChangeText={setDamageText} placeholder={t('rt.damagePh')} multiline style={{ minHeight: 40 }} error={!!damageError} />
            <T size={12} subtle>{t('rt.damageNote')}</T>
          </>
        )}
        {damageError && (
          <Row gap={6}>
            <CircleAlert size={14} color={p.danger} />
            <T size={12.5} color={p.dangerText}>{damageError}</T>
          </Row>
        )}
      </Card>
    </Screen>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  const p = usePalette();
  return (
    <View style={{ flex: 1, backgroundColor: p.surface, borderRadius: 16, borderWidth: 1, borderColor: p.border, padding: 12, gap: 4 }}>
      {icon}
      <T size={20} weight="800">{value}</T>
      <T size={11.5} subtle>{label}</T>
    </View>
  );
}
