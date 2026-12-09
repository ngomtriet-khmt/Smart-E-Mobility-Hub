import { Injectable } from '@nestjs/common';
import { Clock } from '../common/util/clock';
import type { Hub, SharedVehicle } from '../domain/entities';
import { ResourceType } from '../domain/enums';
import { GeoPoint, SearchCriteria, SystemConfig } from '../domain/valueobjects';
import { HubRecommendation } from '../service/dto/hub-recommendation';
import { countAvailableResource } from '../service/hub-resource.util';
import { HubService } from '../service/hub.service';
import { ReservationService } from '../service/reservation.service';
import { VehicleService } from '../service/vehicle.service';

export type SearchOutcome = 'FOUND' | 'NO_NEARBY_SHOW_ALTERNATIVES' | 'NONE_IN_NETWORK';

export interface SearchResult {
  outcome: SearchOutcome;
  hubs: HubRecommendation[];
}

/**
 * UC01, UC02: tìm phương tiện và Hub. Vị trí xuất phát (GPS hoặc địa điểm chọn tay)
 * do client – LocationService ở student-app – xác định rồi gửi kèm tiêu chí (quy tắc 4 của Development view).
 */
@Injectable()
export class HubSearchController {
  constructor(
    private readonly hubService: HubService,
    private readonly vehicleService: VehicleService,
    private readonly reservationService: ReservationService,
  ) {}

  /** Bộ tiêu chí mặc định; nếu được gọi từ UC04–UC06 thì điền sẵn loại tài nguyên (Alt 1). */
  startSearch(preselectedType: ResourceType | null): { resourceType: ResourceType; radiusMeters: number } {
    return { resourceType: preselectedType ?? ResourceType.SHARED_VEHICLE, radiusMeters: SystemConfig.DEFAULT_SEARCH_RADIUS_METERS };
  }

  /** UC01 bước 4–5: lọc Hub còn tài nguyên, sắp theo khoảng cách. Không có Hub gần → AUTO-04 (Alt 3). */
  searchHubs(criteria: SearchCriteria): SearchResult {
    const ref = criteria.getReferencePoint();
    const nearby = this.hubService
      .findHubsByCriteria(criteria)
      .map((h) => this.toRecommendation(h, ref, criteria, false))
      .sort((a, b) => a.getDistanceMeters() - b.getDistanceMeters());
    if (nearby.length > 0) return { outcome: 'FOUND', hubs: nearby };

    const alternatives = this.hubService
      .getAllHubs()
      .filter((h) => countAvailableResource(h, criteria.getResourceType(), criteria.getVehicleType()) > 0)
      .map((h) => this.toRecommendation(h, ref, criteria, true))
      .sort((a, b) => a.getDistanceMeters() - b.getDistanceMeters())
      .slice(0, 3);
    return alternatives.length > 0
      ? { outcome: 'NO_NEARBY_SHOW_ALTERNATIVES', hubs: alternatives }
      : { outcome: 'NONE_IN_NETWORK', hubs: [] };
  }

  /** Danh sách tất cả Hub kèm số liệu, dùng cho bản đồ và trang chủ sinh viên. */
  listHubsAround(point: GeoPoint): HubRecommendation[] {
    const criteria = new SearchCriteria(ResourceType.SHARED_VEHICLE, null, point, null, Number.MAX_SAFE_INTEGER);
    return this.hubService
      .getAllHubs()
      .map((h) => this.toRecommendation(h, point, criteria, false))
      .sort((a, b) => a.getDistanceMeters() - b.getDistanceMeters());
  }

  getHubDetails(hubId: string): Hub | null {
    return this.hubService.getHubById(hubId);
  }

  getVehicleDetails(vehicleId: string): SharedVehicle | null {
    return this.vehicleService.findById(vehicleId);
  }

  /** Xe khả dụng tại Hub để chọn đặt (UC04 bước chọn xe). */
  getBookableVehicles(hub: Hub): SharedVehicle[] {
    return hub
      .getAvailableVehicles(SystemConfig.MIN_RENTAL_BATTERY_PCT)
      .filter((v) => !this.reservationService.hasValidReservationForVehicle(v.getVehicleId()))
      .sort((a, b) => b.getBatteryLevel() - a.getBatteryLevel());
  }

  /** UC01 Alt 6: tài nguyên của Hub đã chọn vừa hết → gợi ý Hub thay thế. */
  suggestAlternatives(hubId: string, type: ResourceType): HubRecommendation[] {
    const hub = this.hubService.getHubById(hubId);
    return hub ? this.hubService.suggestAlternativesAround(hub, type) : [];
  }

  isHubDataStale(hub: Hub): boolean {
    return hub.isDataStale(Clock.now(), SystemConfig.STALE_TELEMETRY_SECONDS);
  }

  private toRecommendation(hub: Hub, ref: GeoPoint, criteria: SearchCriteria, alternative: boolean): HubRecommendation {
    const count = countAvailableResource(hub, criteria.getResourceType(), criteria.getVehicleType());
    return new HubRecommendation(
      hub,
      Math.round(hub.getCoordinates().distanceMetersTo(ref)),
      count,
      alternative ? 'Hub xa hơn còn tài nguyên (AUTO-04)' : 'Trong bán kính tìm kiếm',
      alternative,
    );
  }
}
