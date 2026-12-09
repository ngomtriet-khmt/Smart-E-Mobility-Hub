import { LANDMARKS, type Landmark, type ResourceType, type VehicleType } from '@ehub/ui-common';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bike, Flag, LocateFixed, MapPin, Navigation, PlugZap, Search, SquareParking } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Card, Chip, Header, Row, Screen, SectionTitle, Sheet, T } from '../../components/ui';
import { locationService, useCurrentPlace } from '../../location/location-service';
import { usePalette, useT } from '../../state/base-ui';

/** S03 – Tìm kiếm Hub (UC01 bước 1–3, Exception chưa cấp quyền vị trí, Alt chọn vị trí thủ công). */
export function SearchScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const params = useLocalSearchParams<{ resource?: ResourceType }>();
  const place = useCurrentPlace();
  const [resource, setResource] = useState<ResourceType>(params.resource ?? 'SHARED_VEHICLE');
  const [vehicleType, setVehicleType] = useState<VehicleType | 'ALL'>('ALL');
  const [destination, setDestination] = useState<Landmark | null>(null);
  const [gpsDialog, setGpsDialog] = useState(false);
  const [picker, setPicker] = useState<'origin' | 'destination' | null>(null);

  useEffect(() => {
    if (locationService.getPermission() === 'unknown') setGpsDialog(true);
  }, []);

  const allowGps = async () => {
    setGpsDialog(false);
    const ok = await locationService.requestGps();
    if (!ok) setPicker('origin');
  };

  const search = () =>
    router.push({
      pathname: '/results',
      params: {
        resource,
        vehicleType: resource === 'SHARED_VEHICLE' && vehicleType !== 'ALL' ? vehicleType : '',
        lat: String(place.latitude),
        lng: String(place.longitude),
        origin: place.name,
        destLat: destination ? String(destination.latitude) : '',
        destLng: destination ? String(destination.longitude) : '',
        dest: destination?.name ?? '',
      },
    });

  const resources: { v: ResourceType; label: string; icon: React.ReactNode }[] = [
    { v: 'SHARED_VEHICLE', label: t('resource.SHARED_VEHICLE'), icon: <Bike size={16} color={resource === 'SHARED_VEHICLE' ? p.primary : p.textSubtle} /> },
    { v: 'PARKING_SLOT', label: t('resource.PARKING_SLOT'), icon: <SquareParking size={16} color={resource === 'PARKING_SLOT' ? p.primary : p.textSubtle} /> },
    { v: 'CHARGING_POINT', label: t('resource.CHARGING_POINT'), icon: <PlugZap size={16} color={resource === 'CHARGING_POINT' ? p.primary : p.textSubtle} /> },
  ];

  return (
    <Screen footer={<Btn title={t('sr.search')} icon={<Search size={18} color="#fff" />} onPress={search} />}>
      <Header title={t('sr.title')} subtitle={t('sr.criteria')} onBack={() => router.back()} />

      <Pressable onPress={() => setPicker('destination')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 14, borderWidth: 1, borderColor: p.borderStrong, backgroundColor: p.surface, paddingHorizontal: 14 }}>
          <Search size={18} color={p.textSubtle} />
          <T muted={!destination} style={{ flex: 1 }}>{destination?.name ?? t('sr.placePh')}</T>
        </View>
      </Pressable>

      <SectionTitle title={t('sr.resource')} />
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {resources.map((r) => (
          <Chip key={r.v} label={r.label} icon={r.icon} active={resource === r.v} onPress={() => setResource(r.v)} />
        ))}
      </Row>

      {resource === 'SHARED_VEHICLE' && (
        <>
          <SectionTitle title={t('sr.vehicleType')} />
          <Row gap={8}>
            {(['ALL', 'E_BIKE', 'E_MOTORBIKE'] as const).map((v) => (
              <Chip key={v} label={v === 'ALL' ? t('sr.anyType') : t(`vehicleType.${v}`)} active={vehicleType === v} onPress={() => setVehicleType(v)} />
            ))}
          </Row>
        </>
      )}

      <Card>
        <Pressable onPress={() => setPicker('origin')}>
          <Row>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: p.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <LocateFixed size={18} color={p.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <T size={12} subtle>{t('sr.origin')}</T>
              <T weight="700">{place.source === 'GPS' ? t('sr.currentLocation') : place.name}</T>
            </View>
            <T size={13} weight="700" color={p.primaryText}>{t('sr.change')}</T>
          </Row>
        </Pressable>
        <View style={{ height: 1, backgroundColor: p.border, marginVertical: 4 }} />
        <Pressable onPress={() => setPicker('destination')}>
          <Row>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: p.successSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Flag size={18} color={p.success} />
            </View>
            <View style={{ flex: 1 }}>
              <T size={12} subtle>{t('sr.destination')}</T>
              <T weight="700" muted={!destination}>{destination?.name ?? t('common.optional')}</T>
            </View>
            {destination && (
              <Pressable onPress={() => setDestination(null)} hitSlop={10}>
                <T size={13} weight="700" color={p.dangerText}>✕</T>
              </Pressable>
            )}
          </Row>
        </Pressable>
      </Card>

      <SectionTitle title={t('sr.landmarks')} />
      <View style={{ gap: 8 }}>
        {LANDMARKS.slice(0, 6).map((l) => (
          <Card key={l.id} onPress={() => setDestination(l)} selected={destination?.id === l.id} style={{ paddingVertical: 10 }}>
            <Row>
              <MapPin size={16} color={p.textSubtle} />
              <T style={{ flex: 1 }}>{l.name}</T>
              <Navigation size={14} color={p.textSubtle} />
            </Row>
          </Card>
        ))}
      </View>

      <Sheet visible={gpsDialog} onClose={() => setGpsDialog(false)} title={t('sr.gpsTitle')}>
        <View style={{ alignItems: 'center', gap: 10 }}>
          <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: p.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <LocateFixed size={30} color={p.primary} />
          </View>
          <T muted center>{t('sr.gpsDesc')}</T>
        </View>
        <Btn title={t('sr.allowGps')} onPress={allowGps} />
        <Btn
          title={t('sr.manual')}
          variant="secondary"
          onPress={() => {
            setGpsDialog(false);
            setPicker('origin');
          }}
        />
      </Sheet>

      <Sheet visible={picker !== null} onClose={() => setPicker(null)} title={picker === 'origin' ? t('sr.origin') : t('sr.destination')}>
        <View style={{ gap: 8 }}>
          {LANDMARKS.map((l) => (
            <Pressable
              key={l.id}
              onPress={() => {
                if (picker === 'origin') locationService.choose(l);
                else setDestination(l);
                setPicker(null);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: p.border }}
            >
              <MapPin size={16} color={p.primary} />
              <T style={{ flex: 1 }}>{l.name}</T>
              {((picker === 'origin' && place.name === l.name) || (picker === 'destination' && destination?.id === l.id)) && <T color={p.primary} weight="800">✓</T>}
            </Pressable>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}
