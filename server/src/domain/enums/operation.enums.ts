/** UC11, UC13, AUTO-03, AUTO-07. */
export enum AlertType {
  PARKING_NEAR_FULL = 'PARKING_NEAR_FULL',
  VEHICLE_SHORTAGE = 'VEHICLE_SHORTAGE',
  IOT_DISCONNECTED = 'IOT_DISCONNECTED',
  EQUIPMENT_INCIDENT = 'EQUIPMENT_INCIDENT',
}

export enum AlertStatus {
  OPEN = 'OPEN',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  IN_PROGRESS = 'IN_PROGRESS',
  CLOSED = 'CLOSED',
}

/** UC14, AUTO-07. */
export enum IncidentFaultType {
  VEHICLE_DAMAGE = 'VEHICLE_DAMAGE',
  CHARGER_FAILURE = 'CHARGER_FAILURE',
  LOCK_UNLOCK_FAILURE = 'LOCK_UNLOCK_FAILURE',
  IOT_CONNECTION_LOSS = 'IOT_CONNECTION_LOSS',
}

export enum IncidentStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
}

/** UC14, UC15, UC16. */
export enum PriorityLevel {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

/** UC15. */
export enum TransferStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  PARTIAL_OR_FAILED = 'PARTIAL_OR_FAILED',
  CANCELLED = 'CANCELLED',
}

/** Activity diagram UC16. */
export enum ScheduleStatus {
  PROPOSED = 'PROPOSED',
  ADJUSTED = 'ADJUSTED',
  APPROVED = 'APPROVED',
}

/** Mockup UC16. */
export enum ChargingTaskStatus {
  PROPOSED = 'PROPOSED',
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  ADJUSTED = 'ADJUSTED',
  CONFLICT = 'CONFLICT',
  APPROVED = 'APPROVED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
}

/** State-chart 4.3 (UC11) – trạng thái màn hình giám sát (dùng ở operator-portal). */
export enum MonitoringScreenState {
  CLOSED = 'CLOSED',
  MONITORING = 'MONITORING',
  IOT_DISCONNECTED = 'IOT_DISCONNECTED',
}
