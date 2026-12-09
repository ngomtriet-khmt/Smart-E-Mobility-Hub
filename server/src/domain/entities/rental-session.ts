import { minutesBetween } from '../../common/util/time.util';
import { RentalStatus } from '../enums';
import { TripSummary } from '../valueobjects';
import type { Hub } from './hub';
import type { SharedVehicle } from './shared-vehicle';
import type { Student } from './student';
import type { VehicleReservation } from './vehicle-reservation';

/** Phiên thuê xe – UC07, UC08. */
export class RentalSession {
  private returnHub: Hub | null = null;
  private endTime: Date | null = null;
  private distanceKm = 0;
  private status: RentalStatus = RentalStatus.ONGOING;
  private endedWithLockFailure = false;

  constructor(
    private readonly rentalId: string,
    private readonly student: Student,
    private readonly vehicle: SharedVehicle,
    private readonly pickupHub: Hub,
    private readonly reservation: VehicleReservation | null,
    private readonly startTime: Date,
  ) {}

  getRentalId(): string {
    return this.rentalId;
  }

  getStudent(): Student {
    return this.student;
  }

  getVehicle(): SharedVehicle {
    return this.vehicle;
  }

  getPickupHub(): Hub {
    return this.pickupHub;
  }

  getReturnHub(): Hub | null {
    return this.returnHub;
  }

  getReservation(): VehicleReservation | null {
    return this.reservation;
  }

  getStartTime(): Date {
    return this.startTime;
  }

  getEndTime(): Date | null {
    return this.endTime;
  }

  getDistanceKm(): number {
    return this.distanceKm;
  }

  getStatus(): RentalStatus {
    return this.status;
  }

  isEndedWithLockFailure(): boolean {
    return this.endedWithLockFailure;
  }

  getElapsedMinutes(currentTime: Date): number {
    return minutesBetween(this.startTime, this.endTime ?? currentTime);
  }

  updateDistance(deltaKm: number): void {
    if (deltaKm > 0) this.distanceKm += deltaKm;
  }

  complete(endTime: Date, returnHub: Hub, lockFailed = false): void {
    this.endTime = endTime;
    this.returnHub = returnHub;
    this.status = RentalStatus.COMPLETED;
    this.endedWithLockFailure = lockFailed;
  }

  toTripSummary(): TripSummary {
    return new TripSummary(
      this.rentalId,
      this.vehicle.getVehicleId(),
      this.pickupHub.getName(),
      this.returnHub?.getName() ?? '—',
      this.getElapsedMinutes(this.endTime ?? new Date()),
      Math.round(this.distanceKm * 10) / 10,
      this.vehicle.getBatteryLevel(),
    );
  }
}
