import { ResourceType, VehicleType } from '../enums';
import { GeoPoint } from './geo-point';

/** Bộ tiêu chí tìm kiếm – UC01. */
export class SearchCriteria {
  constructor(
    private readonly resourceType: ResourceType,
    private readonly vehicleType: VehicleType | null,
    private readonly origin: GeoPoint,
    private readonly destination: GeoPoint | null,
    private readonly radiusMeters: number,
  ) {}

  getResourceType(): ResourceType {
    return this.resourceType;
  }

  getVehicleType(): VehicleType | null {
    return this.vehicleType;
  }

  getOrigin(): GeoPoint {
    return this.origin;
  }

  getDestination(): GeoPoint | null {
    return this.destination;
  }

  getRadiusMeters(): number {
    return this.radiusMeters;
  }

  /** Điểm dùng để đo khoảng cách: điểm đến nếu có, ngược lại là điểm xuất phát. */
  getReferencePoint(): GeoPoint {
    return this.destination ?? this.origin;
  }
}
