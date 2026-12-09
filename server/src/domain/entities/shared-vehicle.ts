import { InvalidStateTransitionError } from '../../common/exception/domain.error';
import { SharedVehicleStatus as S, VehicleType } from '../enums';
import { GeoPoint } from '../valueobjects';
import type { Hub } from './hub';
import { Vehicle } from './vehicle';

/** Xe dùng chung – hiện thực state-chart 4.1. */
export class SharedVehicle extends Vehicle {
  private status: S = S.AVAILABLE;
  private currentLocation: GeoPoint;
  private lastTelemetryAt: Date = new Date();

  constructor(
    vehicleId: string,
    vehicleType: VehicleType,
    plateNumber: string,
    batteryLevel: number,
    maxRangeKm: number,
    private readonly qrCode: string,
    private readonly smartLockId: string,
    private currentHub: Hub | null,
    location: GeoPoint,
  ) {
    super(vehicleId, vehicleType, plateNumber, batteryLevel, maxRangeKm);
    this.currentLocation = location;
  }

  getQrCode(): string {
    return this.qrCode;
  }

  getSmartLockId(): string {
    return this.smartLockId;
  }

  getStatus(): S {
    return this.status;
  }

  getCurrentHub(): Hub | null {
    return this.currentHub;
  }

  getCurrentLocation(): GeoPoint {
    return this.currentLocation;
  }

  getLastTelemetryAt(): Date {
    return this.lastTelemetryAt;
  }

  applyTelemetry(location: GeoPoint, batteryLevel: number, at: Date): void {
    this.currentLocation = location;
    this.updateBatteryLevel(batteryLevel);
    this.lastTelemetryAt = at;
  }

  isAvailableForBooking(minBatteryPct: number): boolean {
    return this.status === S.AVAILABLE && this.currentHub !== null && this.getBatteryLevel() >= minBatteryPct;
  }

  isEligibleForTransfer(minBatteryPct: number): boolean {
    return this.isAvailableForBooking(minBatteryPct);
  }

  private transition(allowed: S[], to: S, action: string): void {
    if (!allowed.includes(this.status)) {
      throw new InvalidStateTransitionError(`Xe ${this.getVehicleId()}`, this.status, action);
    }
    this.status = to;
  }

  /** Sẵn sàng → Đã được đặt (UC04). */
  reserveForBooking(): void {
    this.transition([S.AVAILABLE], S.RESERVED, 'đặt trước');
  }

  /** Sẵn sàng / Đã được đặt → Đang sử dụng (UC07). Xe rời Hub. */
  startUse(): void {
    this.transition([S.AVAILABLE, S.RESERVED], S.IN_USE, 'bắt đầu sử dụng');
    this.currentHub = null;
  }

  /** Sẵn sàng → Chờ điều chuyển (UC15). */
  markPendingTransfer(): void {
    this.transition([S.AVAILABLE], S.PENDING_TRANSFER, 'đánh dấu chờ điều chuyển');
  }

  /** → Cần sạc (AUTO-06). */
  markNeedsCharging(): void {
    this.transition([S.AVAILABLE, S.IN_USE, S.CHARGING, S.NEEDS_CHARGING], S.NEEDS_CHARGING, 'chuyển sang cần sạc');
  }

  /** Cần sạc → Đang sạc. */
  startCharging(): void {
    this.transition([S.NEEDS_CHARGING, S.AVAILABLE], S.CHARGING, 'bắt đầu sạc');
  }

  /** Mọi trạng thái → Cần kiểm tra (UC08 Alt 1, UC14, AUTO-07). */
  markNeedsInspection(): void {
    this.status = S.NEEDS_INSPECTION;
  }

  /** Gán xe vào Hub và đưa về Sẵn sàng hoặc Cần sạc nếu pin thấp. */
  releaseToHub(hub: Hub, minBatteryPct: number): void {
    this.currentHub = hub;
    this.currentLocation = hub.getCoordinates();
    this.status = this.isLowBattery(minBatteryPct) ? S.NEEDS_CHARGING : S.AVAILABLE;
  }

  isSharedFleet(): boolean {
    return true;
  }
}
