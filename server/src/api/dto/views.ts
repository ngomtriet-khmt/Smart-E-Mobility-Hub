/**
 * Ánh xạ entity → JSON trả về client (hợp đồng HTTPS/JSON của API Gateway).
 * Client không import mã của server, chỉ biết các kiểu dữ liệu này (xem ui-common/src/types).
 */
import { Clock } from '../../common/util/clock';
import {
  Alert,
  ChargingRequest,
  ChargingSchedule,
  ChargingTask,
  FieldStaff,
  Hub,
  IncidentReport,
  NetworkSnapshot,
  Operator,
  ParkingReservation,
  PrivateVehicle,
  RentalSession,
  Reservation,
  SharedVehicle,
  SimulationResult,
  Student,
  TransferRequest,
  User,
  VehicleReservation,
} from '../../domain/entities';
import { ResourceType, SharedVehicleStatus, VehicleType } from '../../domain/enums';
import { SystemConfig, TimeSlot, TripSummary, ValidationResult } from '../../domain/valueobjects';
import { AllocationResult, HubRecommendation, TransferProposal } from '../../service/dto';

const MIN = SystemConfig.MIN_RENTAL_BATTERY_PCT;
const round1 = (n: number) => Math.round(n * 10) / 10;

export function hubBrief(hub: Hub | null) {
  return hub ? { hubId: hub.getHubId(), name: hub.getName(), locationName: hub.getLocationName() } : null;
}

export function hubView(hub: Hub) {
  const vehicles = hub.getVehicles();
  const byStatus = Object.fromEntries(Object.values(SharedVehicleStatus).map((s) => [s, vehicles.filter((v) => v.getStatus() === s).length]));
  return {
    hubId: hub.getHubId(),
    name: hub.getName(),
    locationName: hub.getLocationName(),
    latitude: hub.getCoordinates().getLatitude(),
    longitude: hub.getCoordinates().getLongitude(),
    radiusMeters: hub.getRadiusMeters(),
    totalCapacity: hub.getTotalParkingCapacity(),
    availableVehicles: hub.getAvailableVehicleCount(MIN),
    availableEBikes: hub.getAvailableVehicleCount(MIN, VehicleType.E_BIKE),
    availableEMotorbikes: hub.getAvailableVehicleCount(MIN, VehicleType.E_MOTORBIKE),
    dockedVehicles: vehicles.length,
    freeParkingSlots: hub.getFreeParkingSlotCount(),
    usedParkingSlots: hub.getTotalParkingCapacity() - hub.getFreeParkingSlotCount(),
    freeChargingPoints: hub.getFreeChargingPointCount(),
    totalChargingPoints: hub.getChargingPoints().length,
    faultyChargingPoints: hub.getChargingPoints().filter((p) => !p.isOperational()).length,
    chargingInUse: hub.getChargingPoints().filter((p) => p.getStatus() === 'CHARGING').length,
    occupancyRate: round1(hub.getParkingOccupancyRate() * 100),
    availabilityRate: round1(hub.getVehicleAvailabilityRate(MIN) * 100),
    loadStatus: hub.getLoadStatus(),
    isOnline: hub.isOnline(),
    isStale: hub.isDataStale(Clock.now(), SystemConfig.STALE_TELEMETRY_SECONDS),
    lastUpdatedAt: hub.getLastUpdatedAt(),
    vehiclesByStatus: byStatus,
    pendingChargingQueue: hub.getPendingChargingQueue().length,
  };
}

export function hubDetailView(hub: Hub) {
  return {
    ...hubView(hub),
    vehicles: hub.getVehicles().map(vehicleView),
    parkingSlots: hub.getParkingSlots().map((s) => ({ slotId: s.getSlotId(), slotCode: s.getSlotCode(), status: s.getStatus(), vehicleId: s.getOccupiedByVehicleId() })),
    chargingPoints: hub.getChargingPoints().map((p) => ({
      pointId: p.getPointId(),
      pointCode: p.getPointCode(),
      powerKw: p.getPowerKw(),
      status: p.getStatus(),
      vehicleId: p.getCurrentVehicleId(),
    })),
    chargingQueue: hub.getPendingChargingQueue().map((q) => ({
      vehicleId: q.getVehicle().getVehicleId(),
      priority: q.getPriority(),
      enqueuedAt: q.getEnqueuedAt(),
      batteryLevel: Math.round(q.getVehicle().getBatteryLevel()),
    })),
  };
}

export function recommendationView(r: HubRecommendation) {
  return {
    hub: hubView(r.getHub()),
    distanceMeters: r.getDistanceMeters(),
    availableResourceCount: r.getAvailableResourceCount(),
    reason: r.getReason(),
    isAlternative: r.isAlternativeSuggestion(),
  };
}

export function vehicleView(v: SharedVehicle) {
  return {
    vehicleId: v.getVehicleId(),
    vehicleType: v.getVehicleType(),
    plateNumber: v.getPlateNumber(),
    batteryLevel: Math.round(v.getBatteryLevel()),
    estimatedRangeKm: v.getEstimatedRangeKm(),
    maxRangeKm: v.getMaxRangeKm(),
    status: v.getStatus(),
    qrCode: v.getQrCode(),
    smartLockId: v.getSmartLockId(),
    hub: hubBrief(v.getCurrentHub()),
    lastTelemetryAt: v.getLastTelemetryAt(),
    availableForBooking: v.isAvailableForBooking(MIN),
  };
}

export function privateVehicleView(v: PrivateVehicle) {
  return {
    vehicleId: v.getVehicleId(),
    vehicleType: v.getVehicleType(),
    plateNumber: v.getPlateNumber(),
    batteryLevel: Math.round(v.getBatteryLevel()),
    modelName: v.getModelName(),
    registrationTag: v.getRegistrationTag(),
  };
}

export function timeSlotView(slot: TimeSlot) {
  return { start: slot.getStartTime(), end: slot.getEndTime() };
}

export function userView(user: User) {
  const base = {
    userId: user.getUserId(),
    username: user.getUsername(),
    fullName: user.getFullName(),
    email: user.getEmail(),
    role: user.getRole(),
    themeMode: user.getThemeMode(),
    language: user.getLanguage(),
    dashboardRoute: user.getDashboardRoute(),
  };
  if (user instanceof Student) {
    return {
      ...base,
      studentCode: user.getStudentCode(),
      university: user.getUniversity(),
      privateVehicles: user.getPrivateVehicles().map(privateVehicleView),
      activeRentalId: user.getActiveRental()?.getRentalId() ?? null,
    };
  }
  if (user instanceof Operator) {
    return { ...base, operatorCode: user.getOperatorCode(), assignedZone: user.getAssignedZone(), shiftSchedule: user.getShiftSchedule() };
  }
  return base;
}

export function reservationView(r: Reservation) {
  const base = {
    reservationId: r.getReservationId(),
    status: r.getStatus(),
    hub: hubBrief(r.getHub()),
    createdAt: r.getCreatedAt(),
    expiresAt: r.getExpiresAt(),
    resourceLabel: r.getResourceLabel(),
    isActive: r.isActive(),
  };
  if (r instanceof VehicleReservation) {
    return { ...base, kind: 'VEHICLE' as const, vehicle: vehicleView(r.getVehicle()), holdMinutes: r.getHoldMinutes() };
  }
  if (r instanceof ParkingReservation) {
    const pv = r.getPrivateVehicle();
    return { ...base, kind: 'PARKING' as const, arrivalTime: r.getArrivalTime(), slotCode: r.getParkingSlot()?.getSlotCode() ?? null, privateVehicle: pv ? privateVehicleView(pv) : null };
  }
  if (r instanceof ChargingRequest) {
    return {
      ...base,
      kind: 'CHARGING' as const,
      requestedDate: r.getRequestedDate(),
      timeSlot: timeSlotView(r.getTimeSlot()),
      privateVehicle: privateVehicleView(r.getPrivateVehicle()),
      assignedPointCode: r.getAssignedPoint()?.getPointCode() ?? null,
      studentName: r.getStudent().getFullName(),
    };
  }
  return { ...base, kind: 'UNKNOWN' as const };
}

export function allocationView(result: AllocationResult) {
  const reservation = result.getReservation();
  return {
    status: result.getStatus(),
    message: result.getMessage(),
    reservation: reservation ? reservationView(reservation) : null,
    alternativeHubs: result.getAlternativeHubs().map(recommendationView),
  };
}

export function rentalView(r: RentalSession, distanceKm?: number) {
  const now = Clock.now();
  return {
    rentalId: r.getRentalId(),
    status: r.getStatus(),
    vehicle: vehicleView(r.getVehicle()),
    pickupHub: hubBrief(r.getPickupHub()),
    returnHub: hubBrief(r.getReturnHub()),
    reservationId: r.getReservation()?.getReservationId() ?? null,
    startTime: r.getStartTime(),
    endTime: r.getEndTime(),
    elapsedMinutes: r.getElapsedMinutes(now),
    elapsedSeconds: Math.floor(((r.getEndTime() ?? now).getTime() - r.getStartTime().getTime()) / 1000),
    distanceKm: distanceKm ?? round1(r.getDistanceKm()),
    endedWithLockFailure: r.isEndedWithLockFailure(),
  };
}

export function tripSummaryView(s: TripSummary) {
  return {
    rentalId: s.getRentalId(),
    vehicleId: s.getVehicleId(),
    pickupHubName: s.getPickupHubName(),
    returnHubName: s.getReturnHubName(),
    durationMinutes: s.getDurationMinutes(),
    distanceKm: s.getDistanceKm(),
    remainingBatteryPct: Math.round(s.getRemainingBatteryPct()),
    text: s.formatSummaryText(),
  };
}

export function alertView(a: Alert) {
  return {
    alertId: a.getAlertId(),
    hub: hubBrief(a.getHub()),
    type: a.getType(),
    message: a.getMessage(),
    status: a.getStatus(),
    createdAt: a.getCreatedAt(),
    resolvedAt: a.getResolvedAt(),
  };
}

export function staffView(s: FieldStaff) {
  return { staffId: s.getStaffId(), fullName: s.getFullName(), phone: s.getPhone(), currentZone: s.getCurrentZone(), isAvailable: s.isAvailable() };
}

export function incidentView(i: IncidentReport, resourceStatus?: string | null) {
  return {
    incidentId: i.getIncidentId(),
    hub: hubBrief(i.getHub()),
    resourceId: i.getResourceId(),
    resourceType: i.getResourceType(),
    faultType: i.getFaultType(),
    priority: i.getPriority(),
    description: i.getDescription(),
    status: i.getStatus(),
    assignedStaff: i.getAssignedStaff() ? staffView(i.getAssignedStaff()!) : null,
    reportedBy: i.getReportedBy(),
    createdAt: i.getCreatedAt(),
    resolvedAt: i.getResolvedAt(),
    resolutionPlan: i.getResolutionPlan(),
    log: i.getLog(),
    resourceStatus: resourceStatus ?? null,
  };
}

/** Trạng thái hiện tại của tài nguyên gắn với sự cố (hiển thị ở màn hình chi tiết UC14). */
export function incidentResourceStatus(i: IncidentReport, findVehicle: (id: string) => SharedVehicle | null): string | null {
  if (i.getResourceType() === ResourceType.SHARED_VEHICLE) return findVehicle(i.getResourceId())?.getStatus() ?? null;
  if (i.getResourceType() === ResourceType.CHARGING_POINT) return i.getHub()?.findChargingPointById(i.getResourceId())?.getStatus() ?? null;
  return i.getHub() ? (i.getHub()!.isOnline() ? 'ONLINE' : 'OFFLINE') : null;
}

export function transferView(t: TransferRequest) {
  return {
    requestId: t.getRequestId(),
    source: hubBrief(t.getSourceHub()),
    target: hubBrief(t.getTargetHub()),
    vehicles: t.getVehicles().map(vehicleView),
    vehicleCount: t.getVehicles().length,
    priority: t.getPriority(),
    staff: staffView(t.getAssignedStaff()),
    relatedAlertId: t.getRelatedAlert()?.getAlertId() ?? null,
    status: t.getStatus(),
    createdAt: t.getCreatedAt(),
    completedAt: t.getCompletedAt(),
    movedVehicleIds: t.getMovedVehicleIds(),
  };
}

export function proposalView(p: TransferProposal, selectedCount?: number) {
  if (selectedCount !== undefined) p.recalculateProjection(selectedCount);
  return {
    source: hubView(p.getSourceHub()),
    target: hubView(p.getTargetHub()),
    recommendedCount: p.getRecommendedCount(),
    candidates: p.getCandidateVehicles().map(vehicleView),
    nonEligibleAtSource: p
      .getSourceHub()
      .getVehicles()
      .filter((v) => !v.isEligibleForTransfer(MIN))
      .slice(0, 6)
      .map(vehicleView),
    projection: {
      sourceOccupancyRate: round1(p.getProjectedSourceOccupancyRate() * 100),
      targetOccupancyRate: round1(p.getProjectedTargetOccupancyRate() * 100),
      sourceAvailable: p.getProjectedSourceAvailable(),
      targetAvailable: p.getProjectedTargetAvailable(),
    },
  };
}

export function chargingTaskView(t: ChargingTask) {
  const v = t.getVehicle();
  const shared = v instanceof SharedVehicle;
  return {
    taskId: t.getTaskId(),
    vehicleId: v.getVehicleId(),
    vehicleKind: shared ? 'SHARED' : 'PRIVATE',
    vehicleType: v.getVehicleType(),
    batteryLevel: Math.round(v.getBatteryLevel()),
    hub: hubBrief(t.getHub()),
    pointId: t.getAssignedPoint().getPointId(),
    pointCode: t.getAssignedPoint().getPointCode(),
    pointOperational: t.getAssignedPoint().isOperational(),
    timeSlot: timeSlotView(t.getTimeSlot()),
    priority: t.getPriority(),
    priorityReason: t.getPriorityReason(),
    status: t.getStatus(),
    requestId: t.getSourceRequest()?.getReservationId() ?? null,
    studentName: t.getSourceRequest()?.getStudent().getFullName() ?? null,
  };
}

export function scheduleView(s: ChargingSchedule) {
  const tasks = s.getTasks().sort((a, b) => {
    const order = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 } as const;
    return order[a.getPriority()] - order[b.getPriority()] || a.getTimeSlot().getStartTime().getTime() - b.getTimeSlot().getStartTime().getTime();
  });
  return {
    scheduleId: s.getScheduleId(),
    shiftDate: s.getShiftDate(),
    shiftWindow: timeSlotView(s.getShiftWindow()),
    status: s.getStatus(),
    generatedAt: s.getGeneratedAt(),
    approvedBy: s.getApprovedBy()?.getFullName() ?? null,
    approvedAt: s.getApprovedAt(),
    tasks: tasks.map(chargingTaskView),
    hubCount: new Set(tasks.map((t) => t.getHub().getHubId())).size,
  };
}

export function validationView(v: ValidationResult) {
  return { valid: v.isValid(), errors: v.getErrors(), fieldErrors: v.getFieldErrors() };
}

export function snapshotView(s: NetworkSnapshot) {
  const view = (list: ReturnType<NetworkSnapshot['getHubSnapshots']>) =>
    list.map((h) => ({
      hubId: h.getHubId(),
      hubName: h.getHubName(),
      latitude: h.getLatitude(),
      longitude: h.getLongitude(),
      totalCapacity: h.getTotalCapacity(),
      totalChargers: h.getTotalChargers(),
      availableVehicles: h.getAvailableVehicles(),
      freeParkingSlots: h.getFreeParkingSlots(),
      freeChargingPoints: h.getFreeChargingPoints(),
      predictedDemand: h.getPredictedDemand(),
      loadStatus: h.getPredictedLoadStatus(),
      occupancyRate: round1(h.getPredictedOccupancyRate() * 100),
    }));
  return { snapshotId: s.getSnapshotId(), capturedAt: s.getCapturedAt(), hubs: view(s.getHubSnapshots()), baseline: view(s.getBaselineHubSnapshots()) };
}

export function simulationResultView(r: SimulationResult) {
  return {
    affectedHubCount: r.getAffectedHubCount(),
    additionalDemandCount: r.getAdditionalDemandCount(),
    vehicleShortageCount: r.getVehicleShortageCount(),
    congestionProbabilityPct: r.getCongestionProbabilityPct(),
    headline: r.getHeadline(),
    recommendations: r.getRecommendations().map((c) => ({
      recommendationId: c.getRecommendationId(),
      type: c.getType(),
      sourceHubId: c.getSourceHubId(),
      targetHubId: c.getTargetHubId(),
      vehicleCount: c.getVehicleCount(),
      estimatedTimeMinutes: c.getEstimatedTimeMinutes(),
      priority: c.getPriority(),
      effectiveness: c.getEffectiveness(),
      description: c.getDescription(),
      selected: c.isSelected(),
    })),
  };
}
