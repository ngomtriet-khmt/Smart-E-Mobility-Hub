/**
 * Hợp đồng HTTPS/JSON giữa client và e-SmartHub Server (quy tắc "client chỉ biết hợp đồng API").
 * Giữ đồng bộ với server/src/api/dto/views.ts.
 */
export type UserRole = 'STUDENT' | 'OPERATOR';
export type ThemeMode = 'LIGHT' | 'DARK';
export type Language = 'VI' | 'EN';
export type ResourceType = 'SHARED_VEHICLE' | 'PARKING_SLOT' | 'CHARGING_POINT';
export type VehicleType = 'E_BIKE' | 'E_MOTORBIKE';
export type SharedVehicleStatus = 'AVAILABLE' | 'RESERVED' | 'IN_USE' | 'NEEDS_CHARGING' | 'CHARGING' | 'NEEDS_INSPECTION' | 'PENDING_TRANSFER';
export type HubLoadStatus = 'BALANCED' | 'OVERLOAD_RISK' | 'DEPLETED';
export type ReservationStatus = 'ACTIVE' | 'PENDING_APPROVAL' | 'APPROVED' | 'FULFILLED' | 'EXPIRED' | 'CANCELLED';
export type AllocationStatus = 'SUCCESS' | 'UNAVAILABLE' | 'UNVERIFIED';
export type AlertType = 'PARKING_NEAR_FULL' | 'VEHICLE_SHORTAGE' | 'IOT_DISCONNECTED' | 'EQUIPMENT_INCIDENT';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'CLOSED';
export type IncidentFaultType = 'VEHICLE_DAMAGE' | 'CHARGER_FAILURE' | 'LOCK_UNLOCK_FAILURE' | 'IOT_CONNECTION_LOSS';
export type IncidentStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
export type PriorityLevel = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type TransferStatus = 'PENDING' | 'COMPLETED' | 'PARTIAL_OR_FAILED' | 'CANCELLED';
export type ScheduleStatus = 'PROPOSED' | 'ADJUSTED' | 'APPROVED';
export type ChargingTaskStatus = 'PROPOSED' | 'PENDING_APPROVAL' | 'ADJUSTED' | 'CONFLICT' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED';
export type ScenarioType = 'DEMAND_SURGE' | 'HUB_PARKING_FULL' | 'CHARGER_FAILURE' | 'CHARGING_SURGE' | 'VEHICLE_CONCENTRATION' | 'WEATHER_CONGESTION';
export type RecommendationType = 'TRANSFER_VEHICLES' | 'ADJUST_CHARGING_SCHEDULE' | 'REDIRECT_USERS';

export interface HubBrief {
  hubId: string;
  name: string;
  locationName: string;
}

export interface HubView extends HubBrief {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  totalCapacity: number;
  availableVehicles: number;
  availableEBikes: number;
  availableEMotorbikes: number;
  dockedVehicles: number;
  freeParkingSlots: number;
  usedParkingSlots: number;
  freeChargingPoints: number;
  totalChargingPoints: number;
  faultyChargingPoints: number;
  chargingInUse: number;
  /** Tỷ lệ chỗ đỗ đã dùng, đơn vị % (0–100). */
  occupancyRate: number;
  /** Tỷ lệ xe sẵn sàng trên sức chứa, đơn vị % (0–100). */
  availabilityRate: number;
  loadStatus: HubLoadStatus;
  isOnline: boolean;
  isStale: boolean;
  lastUpdatedAt: string;
  vehiclesByStatus: Record<SharedVehicleStatus, number>;
  pendingChargingQueue: number;
}

export interface VehicleView {
  vehicleId: string;
  vehicleType: VehicleType;
  plateNumber: string;
  batteryLevel: number;
  estimatedRangeKm: number;
  maxRangeKm: number;
  status: SharedVehicleStatus;
  qrCode: string;
  smartLockId: string;
  hub: HubBrief | null;
  lastTelemetryAt: string;
  availableForBooking: boolean;
}

export interface HubDetailView extends HubView {
  vehicles: VehicleView[];
  parkingSlots: { slotId: string; slotCode: string; status: string; vehicleId: string | null }[];
  chargingPoints: { pointId: string; pointCode: string; powerKw: number; status: string; vehicleId: string | null }[];
  chargingQueue: { vehicleId: string; priority: PriorityLevel; enqueuedAt: string; batteryLevel: number }[];
}

export interface HubRecommendationView {
  hub: HubView;
  distanceMeters: number;
  availableResourceCount: number;
  reason: string;
  isAlternative: boolean;
}

export interface PrivateVehicleView {
  vehicleId: string;
  vehicleType: VehicleType;
  plateNumber: string;
  batteryLevel: number;
  modelName: string;
  registrationTag: string;
}

export interface UserView {
  userId: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  themeMode: ThemeMode;
  language: Language;
  dashboardRoute: string;
  studentCode?: string;
  university?: string;
  privateVehicles?: PrivateVehicleView[];
  activeRentalId?: string | null;
  operatorCode?: string;
  assignedZone?: string;
  shiftSchedule?: string;
}

export interface TimeSlotView {
  start: string;
  end: string;
}

export interface ReservationView {
  reservationId: string;
  kind: 'VEHICLE' | 'PARKING' | 'CHARGING';
  status: ReservationStatus;
  hub: HubBrief;
  createdAt: string;
  expiresAt: string;
  resourceLabel: string;
  isActive: boolean;
  vehicle?: VehicleView;
  holdMinutes?: number;
  arrivalTime?: string;
  slotCode?: string | null;
  privateVehicle?: PrivateVehicleView | null;
  requestedDate?: string;
  timeSlot?: TimeSlotView;
  assignedPointCode?: string | null;
  studentName?: string;
}

export interface AllocationView {
  status: AllocationStatus;
  message: string;
  reservation: ReservationView | null;
  alternativeHubs: HubRecommendationView[];
}

export interface RentalView {
  rentalId: string;
  status: 'ONGOING' | 'COMPLETED';
  vehicle: VehicleView;
  pickupHub: HubBrief;
  returnHub: HubBrief | null;
  reservationId: string | null;
  startTime: string;
  endTime: string | null;
  elapsedMinutes: number;
  elapsedSeconds: number;
  distanceKm: number;
  endedWithLockFailure: boolean;
}

export interface TripSummaryView {
  rentalId: string;
  vehicleId: string;
  pickupHubName: string;
  returnHubName: string;
  durationMinutes: number;
  distanceKm: number;
  remainingBatteryPct: number;
  text: string;
}

export interface AlertView {
  alertId: string;
  hub: HubBrief;
  type: AlertType;
  message: string;
  status: AlertStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface StaffView {
  staffId: string;
  fullName: string;
  phone: string;
  currentZone: string;
  isAvailable: boolean;
}

export interface IncidentView {
  incidentId: string;
  hub: HubBrief | null;
  resourceId: string;
  resourceType: ResourceType;
  faultType: IncidentFaultType;
  priority: PriorityLevel;
  description: string;
  status: IncidentStatus;
  assignedStaff: StaffView | null;
  reportedBy: string;
  createdAt: string;
  resolvedAt: string | null;
  resolutionPlan: string;
  log: { at: string; text: string }[];
  resourceStatus: string | null;
  affectedRequests?: ReservationView[];
}

export interface TransferView {
  requestId: string;
  source: HubBrief;
  target: HubBrief;
  vehicles: VehicleView[];
  vehicleCount: number;
  priority: PriorityLevel;
  staff: StaffView;
  relatedAlertId: string | null;
  status: TransferStatus;
  createdAt: string;
  completedAt: string | null;
  movedVehicleIds: string[];
}

export interface ProposalView {
  source: HubView;
  target: HubView;
  recommendedCount: number;
  candidates: VehicleView[];
  nonEligibleAtSource: VehicleView[];
  projection: { sourceOccupancyRate: number; targetOccupancyRate: number; sourceAvailable: number; targetAvailable: number };
}

export interface ChargingTaskView {
  taskId: string;
  vehicleId: string;
  vehicleKind: 'SHARED' | 'PRIVATE';
  vehicleType: VehicleType;
  batteryLevel: number;
  hub: HubBrief;
  pointId: string;
  pointCode: string;
  pointOperational: boolean;
  timeSlot: TimeSlotView;
  priority: PriorityLevel;
  priorityReason: string;
  status: ChargingTaskStatus;
  requestId: string | null;
  studentName: string | null;
}

export interface ScheduleView {
  scheduleId: string;
  shiftDate: string;
  shiftWindow: TimeSlotView;
  status: ScheduleStatus;
  generatedAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  tasks: ChargingTaskView[];
  hubCount: number;
}

export interface ValidationView {
  valid: boolean;
  errors: string[];
  fieldErrors: Record<string, string>;
}

export interface SnapshotHubView {
  hubId: string;
  hubName: string;
  latitude: number;
  longitude: number;
  totalCapacity: number;
  totalChargers: number;
  availableVehicles: number;
  freeParkingSlots: number;
  freeChargingPoints: number;
  predictedDemand: number;
  loadStatus: HubLoadStatus;
  occupancyRate: number;
}

export interface SnapshotView {
  snapshotId: string;
  capturedAt: string;
  hubs: SnapshotHubView[];
  baseline: SnapshotHubView[];
}

export interface RecommendationView {
  recommendationId: string;
  type: RecommendationType;
  sourceHubId: string | null;
  targetHubId: string | null;
  vehicleCount: number;
  estimatedTimeMinutes: number;
  priority: PriorityLevel;
  effectiveness: 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
  selected: boolean;
}

export interface SimulationResultView {
  affectedHubCount: number;
  additionalDemandCount: number;
  vehicleShortageCount: number;
  congestionProbabilityPct: number;
  headline: string;
  recommendations: RecommendationView[];
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details: Record<string, unknown> | null;
}
