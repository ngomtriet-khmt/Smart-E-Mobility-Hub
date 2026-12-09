import type { HubRecommendationView, ResourceType } from '@ehub/ui-common';
import { useRouter } from 'expo-router';
import { CircleAlert, WifiOff } from 'lucide-react-native';
import { View } from 'react-native';
import { HubCard } from '../../components/HubCard';
import { Btn, ResultHero, SectionTitle, T } from '../../components/ui';
import { useT } from '../../state/base-ui';

/** Màn hình kết quả thất bại dùng chung cho UC04–UC06: tài nguyên không còn (Exception 1) hoặc không xác minh được (Exception 2). */
export function AllocationFailure({
  kind,
  title,
  message,
  alternatives,
  resource,
  onPickHub,
  onRetry,
}: {
  kind: 'UNAVAILABLE' | 'UNVERIFIED';
  title: string;
  message: string;
  alternatives: HubRecommendationView[];
  resource: ResourceType;
  onPickHub: (hubId: string) => void;
  onRetry: () => void;
}) {
  const t = useT();
  const router = useRouter();
  return (
    <View style={{ gap: 14 }}>
      <ResultHero tone={kind === 'UNAVAILABLE' ? 'danger' : 'warning'} icon={kind === 'UNAVAILABLE' ? <CircleAlert size={30} color="#fff" /> : <WifiOff size={28} color="#fff" />} title={title} subtitle={message} />
      {alternatives.length > 0 && (
        <>
          <SectionTitle title={t('rs.alternatives')} subtitle="AUTO-04" />
          {alternatives.map((r) => (
            <HubCard key={r.hub.hubId} rec={r} resource={resource} onPress={() => onPickHub(r.hub.hubId)} />
          ))}
        </>
      )}
      <Btn title={kind === 'UNVERIFIED' ? t('common.retry') : t('rs.chooseAnother')} onPress={onRetry} />
      <Btn title={t('bk.goHome')} variant="secondary" onPress={() => router.replace('/home')} />
      <T size={12} subtle center>{t('rs.noChange')}</T>
    </View>
  );
}
