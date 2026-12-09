import type { HubRecommendationView, ResourceType, VehicleType } from '@ehub/ui-common';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { List, Map as MapIcon, SearchX } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { studentApi, type SearchOutcome } from '../../api/student-api';
import { CampusMap } from '../../components/CampusMap';
import { HubCard } from '../../components/HubCard';
import { Badge, Banner, Btn, Chip, Header, Loading, ResultHero, Row, Screen, T } from '../../components/ui';
import { baseUI, usePalette, useT } from '../../state/base-ui';

/** S04–S06 – Kết quả tìm kiếm Hub (UC01 bước 4–6, Alt 3 không có Hub gần → AUTO-04, Exception hết tài nguyên). */
export function SearchResultsScreen() {
  const t = useT();
  const p = usePalette();
  const router = useRouter();
  const q = useLocalSearchParams<{ resource: ResourceType; vehicleType?: string; lat: string; lng: string; origin?: string; destLat?: string; destLng?: string; dest?: string }>();
  const [outcome, setOutcome] = useState<SearchOutcome | null>(null);
  const [hubs, setHubs] = useState<HubRecommendationView[]>([]);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    studentApi
      .searchHubs({
        resourceType: q.resource,
        vehicleType: q.vehicleType ? (q.vehicleType as VehicleType) : undefined,
        origin: { latitude: Number(q.lat), longitude: Number(q.lng) },
        destination: q.destLat ? { latitude: Number(q.destLat), longitude: Number(q.destLng) } : undefined,
      })
      .then((r) => {
        setOutcome(r.outcome);
        setHubs(r.hubs);
      })
      .catch((e) => {
        baseUI.showError(e);
        setOutcome('NONE_IN_NETWORK');
      });
  }, [q.resource, q.vehicleType, q.lat, q.lng, q.destLat, q.destLng]);

  const place = q.dest || q.origin || '';
  const open = (hubId: string) => router.push({ pathname: '/hub/[hubId]', params: { hubId, resource: q.resource, vehicleType: q.vehicleType ?? '' } });

  return (
    <Screen>
      <Header
        title={q.dest ? t('sr.resultsTitle') : t('sr.resultsTitleOrigin')}
        subtitle={t('sr.resultsDesc', { place })}
        onBack={() => router.back()}
        right={outcome && outcome !== 'NONE_IN_NETWORK' ? <Badge label={t('sr.activeHubs', { n: hubs.length })} tone="success" /> : undefined}
      />
      {!outcome ? (
        <Loading />
      ) : outcome === 'NONE_IN_NETWORK' ? (
        <View style={{ gap: 14, paddingTop: 30 }}>
          <ResultHero tone="neutral" icon={<SearchX size={28} color="#fff" />} title={t('sr.noneTitle')} subtitle={t('sr.noneDesc')} />
          <Btn title={t('sr.changeCriteria')} onPress={() => router.back()} />
        </View>
      ) : (
        <>
          <Row gap={8}>
            <Chip label={t('sr.listView')} icon={<List size={15} color={view === 'list' ? p.primary : p.textSubtle} />} active={view === 'list'} onPress={() => setView('list')} />
            <Chip label={t('sr.mapView')} icon={<MapIcon size={15} color={view === 'map' ? p.primary : p.textSubtle} />} active={view === 'map'} onPress={() => setView('map')} />
            <View style={{ flex: 1 }} />
            <T size={12} subtle>{t(`resource.${q.resource}`)}</T>
          </Row>
          {outcome === 'NO_NEARBY_SHOW_ALTERNATIVES' && <Banner tone="warning" title={t('sr.noNearby')} />}
          {view === 'map' && (
            <>
              <CampusMap
                height={300}
                me={{ latitude: Number(q.lat), longitude: Number(q.lng) }}
                onSelect={setSelected}
                pins={hubs.map((r) => ({ id: r.hub.hubId, latitude: r.hub.latitude, longitude: r.hub.longitude, value: String(r.availableResourceCount), color: r.isAlternative ? p.warning : p.success, selected: selected === r.hub.hubId }))}
              />
              <T size={11.5} subtle center>{t('sr.mapNote')}</T>
            </>
          )}
          <View style={{ gap: 10 }}>
            {(view === 'map' && selected ? hubs.filter((h) => h.hub.hubId === selected) : hubs).map((r) => (
              <HubCard key={r.hub.hubId} rec={r} resource={q.resource} onPress={() => open(r.hub.hubId)} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
