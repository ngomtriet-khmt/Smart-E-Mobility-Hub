import type { Hub } from '../../domain/entities';
import { SearchCriteria } from '../../domain/valueobjects';
import { HubRecommendation } from '../dto/hub-recommendation';
import { countAvailableResource } from '../hub-resource.util';
import type { IHubRecommender } from '../interfaces';

/**
 * Hiện thực IHubRecommender (AUTO-04): chọn các Hub còn tài nguyên tương ứng,
 * sắp xếp theo khoảng cách tới điểm tham chiếu, ưu tiên Hub còn nhiều tài nguyên khi khoảng cách gần nhau.
 */
export class DistanceCapacityRecommender implements IHubRecommender {
  constructor(private readonly maxSuggestions: number = 3) {}

  recommendAlternatives(originHub: Hub | null, criteria: SearchCriteria, allHubs: Hub[]): HubRecommendation[] {
    const reference = originHub?.getCoordinates() ?? criteria.getReferencePoint();
    return allHubs
      .filter((h) => h !== originHub && h.isOnline())
      .map((hub) => ({
        hub,
        distance: hub.getCoordinates().distanceMetersTo(reference),
        count: countAvailableResource(hub, criteria.getResourceType(), criteria.getVehicleType()),
      }))
      .filter((x) => x.count > 0)
      // điểm = khoảng cách, trừ một chút cho Hub còn nhiều tài nguyên (mỗi tài nguyên tương đương 15 m, tối đa 150 m)
      .sort((a, b) => a.distance - Math.min(a.count, 10) * 15 - (b.distance - Math.min(b.count, 10) * 15))
      .slice(0, this.maxSuggestions)
      .map(
        (x) =>
          new HubRecommendation(
            x.hub,
            Math.round(x.distance),
            x.count,
            `Hub gần nhất còn ${x.count} tài nguyên phù hợp`,
            true,
          ),
      );
  }
}
