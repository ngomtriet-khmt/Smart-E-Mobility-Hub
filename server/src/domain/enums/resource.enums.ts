/** UC01, UC03, UC14: loại tài nguyên tại Hub. */
export enum ResourceType {
  SHARED_VEHICLE = 'SHARED_VEHICLE',
  PARKING_SLOT = 'PARKING_SLOT',
  CHARGING_POINT = 'CHARGING_POINT',
}

/** UC01, UC02, UC04: loại phương tiện. */
export enum VehicleType {
  E_BIKE = 'E_BIKE',
  E_MOTORBIKE = 'E_MOTORBIKE',
}

/** State-chart 4.1 + UC08 + UC15: vòng đời xe dùng chung. */
export enum SharedVehicleStatus {
  AVAILABLE = 'AVAILABLE',
  RESERVED = 'RESERVED',
  IN_USE = 'IN_USE',
  NEEDS_CHARGING = 'NEEDS_CHARGING',
  CHARGING = 'CHARGING',
  NEEDS_INSPECTION = 'NEEDS_INSPECTION',
  PENDING_TRANSFER = 'PENDING_TRANSFER',
}

export enum ParkingSlotStatus {
  FREE = 'FREE',
  RESERVED = 'RESERVED',
  OCCUPIED = 'OCCUPIED',
  OUT_OF_SERVICE = 'OUT_OF_SERVICE',
}

/** State-chart 4.2: cổng sạc. */
export enum ChargingPointStatus {
  FREE = 'FREE',
  RESERVED = 'RESERVED',
  CHARGING = 'CHARGING',
  FAULTY = 'FAULTY',
}

/** State-chart 4.2 + AUTO-03: mức tải của Hub. */
export enum HubLoadStatus {
  BALANCED = 'BALANCED',
  OVERLOAD_RISK = 'OVERLOAD_RISK',
  DEPLETED = 'DEPLETED',
}
