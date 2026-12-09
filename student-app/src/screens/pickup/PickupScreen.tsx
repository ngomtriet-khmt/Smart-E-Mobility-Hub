import { ApiError, formatDistance, type HubDetailView, type HubRecommendationView, type RentalView, type ReservationView, type VehicleView } from '@ehub/ui-common';
import { useRouter } from 'expo-router';
import { CircleAlert, Flashlight, Keyboard, LockOpen, MapPin, ScanLine, Undo2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ImageBackground, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { studentApi, type PickupCase } from '../../api/student-api';
import { Badge, Banner, BatteryBar, Btn, Card, Chip, Header, IconCircle, Input, KV, ResultHero, Row, Screen, SectionTitle, Sheet, Steps, T } from '../../components/ui';
import { useCurrentPlace } from '../../location/location-service';
import { baseUI, usePalette, useT } from '../../state/base-ui';
import { PickupStep } from '../../state/flow-states';
import { VehicleIcon } from '../../components/VehicleIcon';

interface Rejection {
  code: string;
  status?: string;
  message: string;
  hubId?: string;
}

/** S24–S33 – Quét QR và nhận xe (UC07): quét → kiểm tra → xác nhận → mở khóa, kèm Alt 1–4 và Exception 1–4. */
export function PickupScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const place = useCurrentPlace();
  const [step, setStep] = useState<PickupStep>(PickupStep.SCANNING);
  const [hubs, setHubs] = useState<HubRecommendationView[]>([]);
  const [atHubId, setAtHubId] = useState<string | null>(null);
  const [atHub, setAtHub] = useState<HubDetailView | null>(null);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const [flash, setFlash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [vehicle, setVehicle] = useState<VehicleView | null>(null);
  const [pickupCase, setPickupCase] = useState<PickupCase | null>(null);
  const [reservation, setReservation] = useState<ReservationView | null>(null);
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const [alternatives, setAlternatives] = useState<VehicleView[]>([]);
  const [failAttempts, setFailAttempts] = useState(0);
  const [cancelSheet, setCancelSheet] = useState(false);
  // Báo trước nếu sinh viên đang có chuyến đi (kiểm tra chính thức vẫn ở bước 4 – Exception 3 UC07).
  const [openRental, setOpenRental] = useState<RentalView | null>(null);
  useEffect(() => {
    studentApi.currentRental().then(setOpenRental).catch(() => setOpenRental(null));
  }, [step]);

  // Sinh viên đang đứng ở Hub gần nhất (trong bán kính) – dùng cho kiểm tra "xe không thuộc Hub hiện tại".
  useEffect(() => {
    studentApi
      .hubsAround(place)
      .then((list) => {
        setHubs(list);
        const near = list.find((r) => r.distanceMeters <= r.hub.radiusMeters) ?? list[0];
        setAtHubId((cur) => cur ?? near?.hub.hubId ?? null);
      })
      .catch((e) => baseUI.showError(e));
  }, [place]);

  useEffect(() => {
    if (atHubId) studentApi.hubDetail(atHubId).then(setAtHub).catch(() => undefined);
  }, [atHubId, step]);

  const studentLocation = atHub ? { latitude: atHub.latitude, longitude: atHub.longitude } : place;

  const reject = async (err: unknown) => {
    if (!(err instanceof ApiError)) {
      baseUI.showError(err);
      return;
    }
    const d = (err.details ?? {}) as { status?: string; hubId?: string; vehicleHubId?: string; alternatives?: VehicleView[]; attempts?: number };
    const hubId = d.hubId ?? d.vehicleHubId ?? atHubId ?? undefined;
    if (err.code === 'UNLOCK_FAILED') {
      setFailAttempts(d.attempts ?? 2);
      setAlternatives(d.alternatives ?? []);
      setStep(PickupStep.UNLOCK_FAILED);
      return;
    }
    setRejection({ code: err.code, status: d.status, message: err.message, hubId });
    setAlternatives(hubId && err.code !== 'OPEN_RENTAL_EXISTS' ? await studentApi.pickupAlternatives(atHubId ?? hubId).catch(() => []) : []);
    setStep(PickupStep.REJECTED);
  };

  // Bước 3–4: quét / nhập mã → server kiểm tra điều kiện.
  const scan = async (value: string) => {
    if (!value.trim()) return;
    setManual(false);
    setBusy(true);
    try {
      const res = await studentApi.scan(value.trim().toUpperCase(), studentLocation);
      setVehicle(res.vehicle);
      setPickupCase(res.pickupCase);
      setReservation(res.reservation);
      setStep(res.pickupCase === 'OTHER_RESERVATION_CONFLICT' ? PickupStep.CONFLICT : PickupStep.CONFIRM);
    } catch (e) {
      await reject(e);
    } finally {
      setBusy(false);
    }
  };

  // Alt 2: đang giữ xe khác → nhận xe đã đặt hoặc hủy đơn để nhận xe vừa quét.
  const resolveConflict = async (cancelOld: boolean) => {
    if (!reservation) return;
    setBusy(true);
    try {
      await studentApi.resolveConflict(reservation.reservationId, cancelOld);
      if (cancelOld) {
        setPickupCase('WALK_IN');
        setReservation(null);
        setStep(PickupStep.CONFIRM);
      } else {
        setStep(PickupStep.RESERVED_LOCATION);
      }
    } catch (e) {
      await reject(e);
    } finally {
      setBusy(false);
    }
  };

  // Bước 6–9: xác nhận → gửi lệnh mở khóa (thử lại 1 lần) → bắt đầu tính giờ.
  const confirm = async () => {
    if (!vehicle) return;
    setStep(PickupStep.UNLOCKING);
    try {
      const res = await studentApi.confirmPickup(vehicle.vehicleId);
      router.replace({ pathname: '/trip', params: { started: '1', attempts: String(res.unlockAttempts) } });
    } catch (e) {
      await reject(e);
    }
  };

  const reset = () => {
    setVehicle(null);
    setRejection(null);
    setReservation(null);
    setPickupCase(null);
    setCode('');
    setStep(PickupStep.SCANNING);
  };

  if (step === PickupStep.SCANNING) {
    return (
      <ScanView
        busy={busy}
        flash={flash}
        onFlash={() => setFlash((f) => !f)}
        onManual={() => setManual(true)}
        onClose={() => router.back()}
        hubs={hubs}
        atHub={atHub}
        onChangeHub={setAtHubId}
        openRental={openRental}
        onGoTrip={() => router.push('/trip')}
        onGoReturn={() => openRental && router.push({ pathname: '/return', params: { rentalId: openRental.rentalId } })}
        onScan={scan}
        manual={manual}
        code={code}
        setCode={setCode}
        closeManual={() => setManual(false)}
      />
    );
  }

  const steps = [t('pu.step1'), t('pu.step2'), t('pu.step3')];

  if (step === PickupStep.UNLOCKING && vehicle) {
    return (
      <Screen>
        <Steps steps={steps} current={2} />
        <View style={{ alignItems: 'center', gap: 16, paddingTop: 60 }}>
          <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: p.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={p.primary} />
          </View>
          <T size={22} weight="800">{t('pu.unlocking')}</T>
          <T muted center>{t('pu.unlockingDesc', { lock: vehicle.smartLockId })}</T>
          <Badge label={`${vehicle.vehicleId} · ${vehicle.hub?.name ?? ''}`} tone="primary" dot={false} />
        </View>
      </Screen>
    );
  }

  if (step === PickupStep.UNLOCK_FAILED && vehicle) {
    return (
      <Screen footer={<><Btn title={t('pu.scanAgain')} onPress={reset} /><Btn title={t('bk.goHome')} variant="secondary" onPress={() => router.replace('/home')} /></>}>
        <ResultHero tone="danger" icon={<LockOpen size={30} color="#fff" />} title={t('pu.unlockFailTitle')} subtitle={t('pu.unlockFailDesc', { lock: vehicle.smartLockId, n: failAttempts })} />
        <VehicleList title={t('pu.otherVehicles')} vehicles={alternatives} onPick={(v) => scan(v.vehicleId)} empty={t('pu.noOther')} />
      </Screen>
    );
  }

  if (step === PickupStep.REJECTED && rejection) {
    const key = rejection.code === 'VEHICLE_UNAVAILABLE' || rejection.code === 'VEHICLE_LOW_BATTERY' || rejection.code === 'VEHICLE_RESERVED_BY_OTHER' ? rejection.status ?? rejection.code : rejection.code;
    const title = t(`pu.err.${key}`) !== `pu.err.${key}` ? t(`pu.err.${key}`) : rejection.code === 'VEHICLE_RESERVED_BY_OTHER' ? t('pu.err.VEHICLE_RESERVED_BY_OTHER') : t('common.error');
    return (
      <Screen footer={rejection.code === 'OPEN_RENTAL_EXISTS' ? <Btn title={t('pu.goTrip')} onPress={() => router.replace('/trip')} /> : <Btn title={t('pu.scanAgain')} onPress={reset} />}>
        <Header title={t('pu.title')} onBack={reset} />
        <ResultHero tone={rejection.code === 'OPEN_RENTAL_EXISTS' ? 'warning' : 'danger'} icon={<CircleAlert size={30} color="#fff" />} title={title} subtitle={rejection.message} />
        <Banner tone="neutral">{rejection.code === 'OPEN_RENTAL_EXISTS' ? t('pu.errDesc.OPEN_RENTAL_EXISTS') : t('pu.errDesc.default')}</Banner>
        {rejection.code !== 'OPEN_RENTAL_EXISTS' && <VehicleList title={t('pu.otherVehicles')} vehicles={alternatives} onPick={(v) => scan(v.vehicleId)} empty={t('pu.noOther')} />}
      </Screen>
    );
  }

  if (step === PickupStep.RESERVED_LOCATION && reservation) {
    return (
      <Screen footer={<Btn title={t('pu.scanAgain')} onPress={reset} />}>
        <Header title={t('pu.reservedLocation')} onBack={reset} />
        <ResultHero tone="primary" icon={<MapPin size={30} color="#fff" />} title={reservation.vehicle?.vehicleId ?? ''} subtitle={t('pu.reservedLocationDesc', { v: reservation.vehicle?.vehicleId ?? '', hub: reservation.hub.name })} />
        <Card>
          <KV label={t('rs.code')} value={reservation.reservationId} valueMono />
          <KV label="Hub" value={reservation.hub.name} />
        </Card>
      </Screen>
    );
  }

  if (step === PickupStep.CONFLICT && vehicle && reservation) {
    return (
      <Screen>
        <Header title={t('pu.title')} onBack={reset} />
        <Steps steps={steps} current={1} />
        <ResultHero tone="warning" icon={<VehicleIcon type={vehicle.vehicleType} size={30} color="#fff" />} title={t('pu.conflictTitle')} subtitle={t('pu.conflictDesc', { reserved: reservation.vehicle?.vehicleId ?? '', id: reservation.reservationId, scanned: vehicle.vehicleId })} />
        <Btn title={t('pu.keepReserved')} onPress={() => resolveConflict(false)} loading={busy} />
        <Btn title={t('pu.cancelAndTake', { v: vehicle.vehicleId })} variant="secondary" onPress={() => resolveConflict(true)} disabled={busy} />
      </Screen>
    );
  }

  // CONFIRM
  if (!vehicle) return null;
  return (
    <Screen
      footer={
        <>
          <Btn title={t('pu.confirm')} icon={<LockOpen size={18} color="#fff" />} onPress={confirm} />
          <Btn title={t('pu.cancel')} variant="secondary" onPress={() => setCancelSheet(true)} />
        </>
      }
    >
      <Header title={pickupCase === 'OWN_RESERVATION' ? t('pu.ownTitle') : t('pu.readyTitle')} subtitle={t('pu.readyDesc')} onBack={() => setCancelSheet(true)} />
      <Steps steps={steps} current={1} />
      <Card style={{ alignItems: 'center', paddingVertical: 20 }}>
        <IconCircle size={80} tone="success">
          <VehicleIcon type={vehicle.vehicleType} size={42} color={p.success} />
        </IconCircle>
        <T size={26} weight="800" monoFont>{vehicle.vehicleId}</T>
        <Row>
          <Badge label={t(`vehicleType.${vehicle.vehicleType}`)} tone="neutral" dot={false} />
          <Badge label={t(`vehicleStatus.${vehicle.status}`)} tone="success" />
        </Row>
      </Card>
      <Card>
        <BatteryBar level={vehicle.batteryLevel} width={200} />
        <KV label={t('pu.estRange')} value={`${vehicle.estimatedRangeKm} km`} />
        <KV label="Hub" value={vehicle.hub?.name ?? '—'} />
        <KV label={t('bk.plate')} value={vehicle.plateNumber} valueMono />
        <KV label={t('pu.smartLock')} value={vehicle.smartLockId} valueMono />
      </Card>
      {pickupCase === 'OWN_RESERVATION' && reservation && <Banner tone="primary">{t('pu.ownDesc', { id: reservation.reservationId })}</Banner>}
      {pickupCase === 'EXPIRED_RESERVATION_WALK_IN' && <Banner tone="warning">{t('pu.expiredNote')}</Banner>}
      {pickupCase === 'WALK_IN' && <Banner tone="success">{t('pu.okNote')}</Banner>}
      <T size={12} subtle center>{t('pu.timeNote')}</T>

      <Sheet visible={cancelSheet} onClose={() => setCancelSheet(false)} title={t('pu.cancelTitle')}>
        <T muted>{t('pu.cancelDesc')}</T>
        <Btn title={t('pu.cancelConfirm')} variant="danger" onPress={() => { setCancelSheet(false); router.back(); }} />
        <Btn title={t('pu.keepGoing')} variant="secondary" onPress={() => setCancelSheet(false)} />
      </Sheet>
    </Screen>
  );
}

function VehicleList({ title, vehicles, onPick, empty }: { title: string; vehicles: VehicleView[]; onPick: (v: VehicleView) => void; empty: string }) {
  const p = usePalette();
  return (
    <>
      <SectionTitle title={title} />
      {vehicles.length === 0 ? (
        <T muted>{empty}</T>
      ) : (
        vehicles.slice(0, 5).map((v) => (
          <Card key={v.vehicleId} onPress={() => onPick(v)} style={{ paddingVertical: 10 }}>
            <Row>
              <VehicleIcon type={v.vehicleType} size={20} color={p.success} />
              <T weight="700" monoFont style={{ flex: 1 }}>{v.vehicleId}</T>
              <BatteryBar level={v.batteryLevel} width={40} />
            </Row>
          </Card>
        ))
      )}
    </>
  );
}

/** Màn hình quét QR (camera mô phỏng): khung quét, đèn flash, nhập mã thủ công và danh sách mã QR quanh bạn. */
function ScanView(props: {
  busy: boolean;
  flash: boolean;
  onFlash: () => void;
  onManual: () => void;
  onClose: () => void;
  hubs: HubRecommendationView[];
  atHub: HubDetailView | null;
  onChangeHub: (id: string) => void;
  openRental: RentalView | null;
  onGoTrip: () => void;
  onGoReturn: () => void;
  onScan: (code: string) => void;
  manual: boolean;
  code: string;
  setCode: (s: string) => void;
  closeManual: () => void;
}) {
  const t = useT();
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { atHub } = props;
  const demoCodes = (atHub?.vehicles ?? []).slice(0, 8);
  const statusTone = (s: string) => (s === 'AVAILABLE' ? 'success' : s === 'RESERVED' ? 'primary' : s === 'IN_USE' ? 'neutral' : 'danger') as 'success' | 'primary' | 'neutral' | 'danger';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ImageBackground source={require('../../../assets/qr-camera.jpg')} style={{ flex: 1 }} resizeMode="cover">
        <View style={{ flex: 1, backgroundColor: props.flash ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.35)', paddingTop: insets.top + 8 }}>
          <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', flex: 1 }}>
            <Row style={{ paddingHorizontal: 16 }}>
              <Pressable onPress={props.onClose} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' }}>
                <X size={22} color="#fff" />
              </Pressable>
              <T color="#fff" weight="700" style={{ flex: 1, textAlign: 'center' }}>{t('pu.title')}</T>
              <Pressable onPress={props.onFlash} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: props.flash ? '#fff' : 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' }}>
                <Flashlight size={20} color={props.flash ? '#000' : '#fff'} />
              </Pressable>
            </Row>
            <View style={{ alignItems: 'center', marginTop: 18, gap: 4 }}>
              <T color="#fff" size={26} weight="800">{t('pu.headline')}</T>
              <T color="#ffffffcc" size={13} center style={{ paddingHorizontal: 40 }}>{t('pu.hint')}</T>
            </View>
            <View style={{ alignSelf: 'center', width: 230, height: 230, marginTop: 22, alignItems: 'center', justifyContent: 'center' }}>
              {[
                { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5 },
                { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5 },
                { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5 },
                { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5 },
              ].map((c, i) => (
                <View key={i} style={{ position: 'absolute', width: 46, height: 46, borderColor: p.primary, borderRadius: 6, ...c }} />
              ))}
              {props.busy ? <ActivityIndicator color="#fff" size="large" /> : <ScanLine size={60} color="#ffffff99" />}
            </View>
            <View style={{ alignItems: 'center', marginTop: 16 }}>
              <Pressable onPress={props.onManual} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 }}>
                <Keyboard size={18} color="#fff" />
                <T color="#fff" weight="700" size={14}>{t('pu.cantRead')} {t('pu.manual')}</T>
              </Pressable>
            </View>

            <View style={{ flex: 1 }} />
            <View style={{ backgroundColor: p.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 14, paddingBottom: Math.max(14, insets.bottom), maxHeight: 360 }}>
              <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                {props.openRental && (
                  <Banner
                    tone="warning"
                    title={t('pu.openTripTitle', { id: props.openRental.vehicle.vehicleId })}
                    action={
                      <Row gap={8} style={{ marginTop: 6 }}>
                        <Btn small title={t('tr.return')} icon={<Undo2 size={14} color="#fff" />} onPress={props.onGoReturn} />
                        <Btn small variant="secondary" title={t('pu.goTrip')} onPress={props.onGoTrip} />
                      </Row>
                    }
                  >
                    {t('pu.openTripDesc')}
                  </Banner>
                )}
                <Row>
                  <MapPin size={15} color={p.primary} />
                  <T size={13} weight="700" style={{ flex: 1 }}>{t('pu.whichHub')}</T>
                </Row>
                <T size={11.5} subtle>{t('pu.whichHubDesc')}</T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {props.hubs.map((h) => (
                    <Chip key={h.hub.hubId} label={`${h.hub.name} · ${formatDistance(h.distanceMeters)}`} active={h.hub.hubId === atHub?.hubId} onPress={() => props.onChangeHub(h.hub.hubId)} />
                  ))}
                </ScrollView>
                <T size={12.5} weight="700">{t('pu.youAreAt', { hub: atHub?.name ?? '…' })}</T>
                <T size={12.5} subtle weight="600">{t('pu.nearby')}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {demoCodes.map((v) => (
                    <Pressable key={v.vehicleId} onPress={() => props.onScan(v.qrCode || v.vehicleId)} style={{ borderWidth: 1, borderColor: p.border, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, gap: 4, minWidth: '30%' }}>
                      <T size={13} weight="800" monoFont>{v.vehicleId}</T>
                      <Row gap={4}>
                        <Badge label={`${Math.round(v.batteryLevel)}%`} tone={statusTone(v.status)} dot={false} />
                      </Row>
                      <T size={10.5} subtle numberOfLines={1}>{t(`vehicleStatus.${v.status}`)}</T>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>
        </View>
      </ImageBackground>

      <Sheet visible={props.manual} onClose={props.closeManual} title={t('pu.manualTitle')}>
        <T muted>{t('pu.manualDesc')}</T>
        <Input value={props.code} onChangeText={(s) => props.setCode(s.toUpperCase())} placeholder={t('pu.manualPh')} autoCapitalize="characters" autoFocus onSubmitEditing={() => props.onScan(props.code)} style={{ fontFamily: 'monospace', fontSize: 18 }} />
        <Btn title={t('pu.check')} onPress={() => props.onScan(props.code)} disabled={props.code.trim().length < 2} />
      </Sheet>
    </View>
  );
}
