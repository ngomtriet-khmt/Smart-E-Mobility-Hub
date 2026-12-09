import type { Hub } from '../domain/entities';
import { ResourceType, VehicleType } from '../domain/enums';
import { SystemConfig } from '../domain/valueobjects';

/** Đếm số tài nguyên còn khả dụng của Hub theo loại tài nguyên (UC01 bước 4). */
export function countAvailableResource(hub: Hub, type: ResourceType, vehicleType: VehicleType | null = null): number {
  switch (type) {
    case ResourceType.SHARED_VEHICLE:
      return hub.getAvailableVehicleCount(SystemConfig.MIN_RENTAL_BATTERY_PCT, vehicleType);
    case ResourceType.PARKING_SLOT:
      return hub.getFreeParkingSlotCount();
    case ResourceType.CHARGING_POINT:
      return hub.getFreeChargingPointCount();
    default:
      return 0;
  }
}
