import { HubLoadStatus, PriorityLevel, SharedVehicleStatus, VehicleType } from '../enums';
import { GeoPoint } from '../valueobjects';
import { ChargingPoint } from './charging-point';
import { ChargingQueueItem } from './charging-queue-item';
import { ParkingSlot } from './parking-slot';
import type { SharedVehicle } from './shared-vehicle';

/** Mobility Hub – trung tâm tài nguyên (state-chart 4.2). */
export class Hub {
  /** Composition: Hub ◆— ParkingSlot. */
  private parkingSlots: ParkingSlot[] = [];
  /** Composition: Hub ◆— ChargingPoint. */
  private chargingPoints: ChargingPoint[] = [];
  /** Aggregation: Hub ◇— SharedVehicle (xe đang đỗ tại Hub). */
  private vehicles: SharedVehicle[] = [];
  /** Composition: Hub ◆— ChargingQueueItem. */
  private chargingQueue: ChargingQueueItem[] = [];
  private loadStatus: HubLoadStatus = HubLoadStatus.BALANCED;
  private online = true;
  private lastUpdatedAt: Date = new Date();

  constructor(
    private readonly hubId: string,
    private readonly name: string,
    private readonly locationName: string,
    private readonly coordinates: GeoPoint,
    private readonly radiusMeters: number,
    private readonly totalParkingCapacity: number,
  ) {
    if (radiusMeters <= 0) throw new Error('radiusMeters phải > 0');
    for (let i = 1; i <= totalParkingCapacity; i++) {
      const code = `P-${String(i).padStart(2, '0')}`;
      this.parkingSlots.push(new ParkingSlot(`${hubId}-${code}`, code));
    }
  }

  // ---- truy vấn cơ bản ----
  getHubId(): string {
    return this.hubId;
  }

  getName(): string {
    return this.name;
  }

  getLocationName(): string {
    return this.locationName;
  }

  getCoordinates(): GeoPoint {
    return this.coordinates;
  }

  getRadiusMeters(): number {
    return this.radiusMeters;
  }

  getTotalParkingCapacity(): number {
    return this.totalParkingCapacity;
  }

  getLoadStatus(): HubLoadStatus {
    return this.loadStatus;
  }

  isOnline(): boolean {
    return this.online;
  }

  getLastUpdatedAt(): Date {
    return this.lastUpdatedAt;
  }

  getParkingSlots(): ParkingSlot[] {
    return [...this.parkingSlots];
  }

  getChargingPoints(): ChargingPoint[] {
    return [...this.chargingPoints];
  }

  getVehicles(): SharedVehicle[] {
    return [...this.vehicles];
  }

  addChargingPoint(point: ChargingPoint): void {
    this.chargingPoints.push(point);
  }

  containsLocation(point: GeoPoint): boolean {
    return this.coordinates.distanceMetersTo(point) <= this.radiusMeters;
  }

  // ---- số liệu tài nguyên ----
  getAvailableVehicleCount(minBatteryPct: number, type: VehicleType | null = null): number {
    return this.getAvailableVehicles(minBatteryPct).filter((v) => !type || v.getVehicleType() === type).length;
  }

  getAvailableVehicles(minBatteryPct: number): SharedVehicle[] {
    return this.vehicles.filter((v) => v.isAvailableForBooking(minBatteryPct));
  }

  countVehiclesByStatus(status: SharedVehicleStatus): number {
    return this.vehicles.filter((v) => v.getStatus() === status).length;
  }

  getFreeParkingSlotCount(): number {
    return this.parkingSlots.filter((s) => s.isFree()).length;
  }

  getFreeChargingPointCount(): number {
    return this.chargingPoints.filter((p) => p.isFree()).length;
  }

  getOperationalChargingPoints(): ChargingPoint[] {
    return this.chargingPoints.filter((p) => p.isOperational());
  }

  /** Tỷ lệ chỗ đỗ đã dùng (gồm chỗ đã giữ). */
  getParkingOccupancyRate(): number {
    if (this.totalParkingCapacity === 0) return 0;
    return (this.totalParkingCapacity - this.getFreeParkingSlotCount()) / this.totalParkingCapacity;
  }

  /** Tỷ lệ xe khả dụng trên sức chứa. */
  getVehicleAvailabilityRate(minBatteryPct = 20): number {
    if (this.totalParkingCapacity === 0) return 0;
    return this.getAvailableVehicleCount(minBatteryPct) / this.totalParkingCapacity;
  }

  hasFreeParkingSlot(): boolean {
    return this.getFreeParkingSlotCount() > 0;
  }

  // ---- thao tác chỗ đỗ và xe ----
  reserveParkingSlot(): ParkingSlot | null {
    const slot = this.parkingSlots.find((s) => s.isFree());
    if (!slot) return null;
    slot.reserve();
    return slot;
  }

  releaseParkingSlot(slotId: string): void {
    this.parkingSlots.find((s) => s.getSlotId() === slotId)?.release();
  }

  findParkingSlotById(slotId: string): ParkingSlot | null {
    return this.parkingSlots.find((s) => s.getSlotId() === slotId) ?? null;
  }

  /** Đưa xe vào một chỗ trống. Trả về false nếu Hub hết chỗ. */
  dockVehicle(vehicle: SharedVehicle): boolean {
    if (this.vehicles.includes(vehicle)) return true;
    const slot = this.parkingSlots.find((s) => s.isFree());
    if (!slot) return false;
    slot.occupy(vehicle.getVehicleId());
    this.vehicles.push(vehicle);
    return true;
  }

  /** Lấy xe ra khỏi Hub và giải phóng chỗ đỗ của xe. */
  undockVehicle(vehicleId: string): SharedVehicle | null {
    const vehicle = this.vehicles.find((v) => v.getVehicleId() === vehicleId) ?? null;
    if (!vehicle) return null;
    this.vehicles = this.vehicles.filter((v) => v !== vehicle);
    this.parkingSlots.find((s) => s.getOccupiedByVehicleId() === vehicleId)?.release();
    return vehicle;
  }

  // ---- hàng đợi sạc (AUTO-06) ----
  enqueueForCharging(vehicle: SharedVehicle, priority: PriorityLevel, enqueuedAt: Date): ChargingQueueItem {
    const existing = this.chargingQueue.find((q) => q.getVehicle() === vehicle && !q.isAssigned());
    if (existing) return existing;
    const item = new ChargingQueueItem(`Q-${this.hubId}-${vehicle.getVehicleId()}-${enqueuedAt.getTime()}`, vehicle, priority, enqueuedAt);
    this.chargingQueue.push(item);
    return item;
  }

  getPendingChargingQueue(): ChargingQueueItem[] {
    return this.chargingQueue.filter((q) => !q.isAssigned());
  }

  removeFromChargingQueue(vehicleId: string): void {
    this.chargingQueue = this.chargingQueue.filter((q) => q.getVehicle().getVehicleId() !== vehicleId || q.isAssigned());
  }

  findChargingPointById(pointId: string): ChargingPoint | null {
    return this.chargingPoints.find((p) => p.getPointId() === pointId || p.getPointCode() === pointId) ?? null;
  }

  // ---- trạng thái tải và kết nối ----
  evaluateLoadStatus(parkingThreshold: number, vehicleThreshold: number): HubLoadStatus {
    const occupancy = this.getParkingOccupancyRate();
    const availability = this.getVehicleAvailabilityRate();
    if (occupancy >= 1 || this.getAvailableVehicleCount(20) === 0) {
      this.loadStatus = HubLoadStatus.DEPLETED;
    } else if (occupancy >= parkingThreshold || availability <= vehicleThreshold) {
      this.loadStatus = HubLoadStatus.OVERLOAD_RISK;
    } else {
      this.loadStatus = HubLoadStatus.BALANCED;
    }
    return this.loadStatus;
  }

  markConnectionStatus(online: boolean, updatedAt: Date): void {
    this.online = online;
    if (online) this.lastUpdatedAt = updatedAt;
  }

  isDataStale(currentTime: Date, maxAgeSeconds: number): boolean {
    return !this.online || currentTime.getTime() - this.lastUpdatedAt.getTime() > maxAgeSeconds * 1000;
  }
}
