import { formatDistance, formatTime, type HubRecommendationView, type ResourceType } from '@ehub/ui-common';
import { Bike, MapPin, PlugZap, SquareParking } from 'lucide-react-native';
import { View } from 'react-native';
import { usePalette, useT } from '../state/base-ui';
import { Badge, Card, Row, T } from './ui';

/** Thẻ Hub trong kết quả tìm kiếm (UC01 bước 5): khoảng cách, tài nguyên còn lại, thời điểm cập nhật. */
export function HubCard({ rec, resource, onPress, selected }: { rec: HubRecommendationView; resource: ResourceType; onPress?: () => void; selected?: boolean }) {
  const p = usePalette();
  const t = useT();
  const h = rec.hub;
  const metric =
    resource === 'SHARED_VEHICLE'
      ? { icon: <Bike size={18} color={p.success} />, value: rec.availableResourceCount, unit: t('sr.availableVehicles') }
      : resource === 'PARKING_SLOT'
        ? { icon: <SquareParking size={18} color={p.primary} />, value: h.freeParkingSlots, unit: t('sr.freeSlots') }
        : { icon: <PlugZap size={18} color={p.warning} />, value: h.freeChargingPoints, unit: t('sr.freeChargers') };
  return (
    <Card onPress={onPress} selected={selected}>
      <Row>
        <View style={{ flex: 1 }}>
          <T size={16} weight="700">{h.name}</T>
          <Row gap={4}>
            <MapPin size={13} color={p.textSubtle} />
            <T size={12.5} subtle numberOfLines={1}>
              {h.locationName} · {formatDistance(rec.distanceMeters)}
            </T>
          </Row>
        </View>
        {rec.isAlternative ? <Badge label="AUTO-04" tone="warning" dot={false} /> : <Badge label={t('sr.active')} tone="success" />}
      </Row>
      <Row gap={14}>
        <Row gap={6}>
          {metric.icon}
          <T size={20} weight="800">{metric.value}</T>
          <T size={13} subtle>{metric.unit}</T>
        </Row>
        <View style={{ flex: 1 }} />
        <T size={11.5} subtle monoFont>{t('sr.updatedAt', { time: formatTime(h.lastUpdatedAt) })}</T>
      </Row>
      {resource === 'SHARED_VEHICLE' && (
        <Row gap={12}>
          <T size={12} muted>{t('vehicleType.E_BIKE')}: <T size={12} weight="700">{h.availableEBikes}</T></T>
          <T size={12} muted>{t('vehicleType.E_MOTORBIKE')}: <T size={12} weight="700">{h.availableEMotorbikes}</T></T>
        </Row>
      )}
    </Card>
  );
}
