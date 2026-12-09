import { Inject, Injectable } from '@nestjs/common';
import type { Hub } from '../domain/entities';
import { ResourceType } from '../domain/enums';
import { GeoPoint, SearchCriteria, SystemConfig } from '../domain/valueobjects';
import { HubRecommendation } from './dto/hub-recommendation';
import { countAvailableResource } from './hub-resource.util';
import type { IHubRecommender } from './interfaces';
import type { IRepository } from './port';
import { HUB_RECOMMENDER, HUB_REPOSITORY } from './tokens';

/** Service dùng chung về Hub – UC01, UC04–UC06, UC08, UC11, UC14–UC17 (Network State Manager). */
@Injectable()
export class HubService {
  constructor(
    @Inject(HUB_REPOSITORY) private readonly hubs: IRepository<Hub>,
    @Inject(HUB_RECOMMENDER) private readonly alternativeRecommender: IHubRecommender,
  ) {}

  getAllHubs(): Hub[] {
    return this.hubs.findAll();
  }

  getHubById(hubId: string): Hub | null {
    return this.hubs.findById(hubId);
  }

  /** Các Hub còn tài nguyên theo tiêu chí và nằm trong bán kính tìm kiếm. */
  findHubsByCriteria(criteria: SearchCriteria): Hub[] {
    const ref = criteria.getReferencePoint();
    return this.getAllHubs().filter(
      (h) =>
        h.getCoordinates().distanceMetersTo(ref) <= criteria.getRadiusMeters() &&
        countAvailableResource(h, criteria.getResourceType(), criteria.getVehicleType()) > 0,
    );
  }

  findHubContainingPoint(point: GeoPoint): Hub | null {
    return (
      this.getAllHubs()
        .filter((h) => h.containsLocation(point))
        .sort((a, b) => a.getCoordinates().distanceMetersTo(point) - b.getCoordinates().distanceMetersTo(point))[0] ?? null
    );
  }

  /** AUTO-04: gợi ý Hub thay thế còn tài nguyên. */
  suggestAlternativeHubs(originHubId: string | null, criteria: SearchCriteria): HubRecommendation[] {
    const origin = originHubId ? this.getHubById(originHubId) : null;
    return this.alternativeRecommender.recommendAlternatives(origin, criteria, this.getAllHubs());
  }

  /** Gợi ý Hub thay thế quanh một Hub cho một loại tài nguyên (dùng chung cho UC04–UC06, UC08, UC14). */
  suggestAlternativesAround(hub: Hub, type: ResourceType): HubRecommendation[] {
    const criteria = new SearchCriteria(type, null, hub.getCoordinates(), null, SystemConfig.DEFAULT_SEARCH_RADIUS_METERS);
    return this.suggestAlternativeHubs(hub.getHubId(), criteria);
  }

  /** Hub dư xe gần nhất để làm Hub nguồn (UC15 bước 3). */
  findNearestSurplusHub(targetHub: Hub): Hub | null {
    const min = SystemConfig.MIN_RENTAL_BATTERY_PCT;
    const threshold = SystemConfig.VEHICLE_SHORTAGE_THRESHOLD;
    return (
      this.getAllHubs()
        .filter((h) => h !== targetHub && h.isOnline())
        .filter((h) => h.getAvailableVehicleCount(min) - Math.ceil(h.getTotalParkingCapacity() * threshold * 2) >= 3)
        // Ưu tiên Hub gần đầy chỗ đỗ (chuyển xe đi giải tỏa luôn cả hai cảnh báo), sau đó theo khoảng cách
        .sort(
          (a, b) =>
            Number(b.getParkingOccupancyRate() >= SystemConfig.PARKING_OVERLOAD_THRESHOLD) -
              Number(a.getParkingOccupancyRate() >= SystemConfig.PARKING_OVERLOAD_THRESHOLD) ||
            a.getCoordinates().distanceMetersTo(targetHub.getCoordinates()) -
              b.getCoordinates().distanceMetersTo(targetHub.getCoordinates()),
        )[0] ?? null
    );
  }

  /** Hub đích gần nhất đang thiếu xe hoặc còn nhiều chỗ đỗ (UC15 Alt 2). */
  findNearestTargetHub(sourceHub: Hub): Hub | null {
    const min = SystemConfig.MIN_RENTAL_BATTERY_PCT;
    return (
      this.getAllHubs()
        .filter((h) => h !== sourceHub && h.isOnline() && h.getFreeParkingSlotCount() >= 3)
        .sort((a, b) => {
          const shortageA = Number(a.getVehicleAvailabilityRate(min) <= SystemConfig.VEHICLE_SHORTAGE_THRESHOLD);
          const shortageB = Number(b.getVehicleAvailabilityRate(min) <= SystemConfig.VEHICLE_SHORTAGE_THRESHOLD);
          return (
            shortageB - shortageA ||
            a.getCoordinates().distanceMetersTo(sourceHub.getCoordinates()) -
              b.getCoordinates().distanceMetersTo(sourceHub.getCoordinates())
          );
        })[0] ?? null
    );
  }

  countOnlineHubs(): number {
    return this.getAllHubs().filter((h) => h.isOnline()).length;
  }
}
