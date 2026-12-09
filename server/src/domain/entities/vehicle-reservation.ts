import { addMinutes } from '../../common/util/time.util';
import { ReservationStatus } from '../enums';
import { SystemConfig } from '../valueobjects';
import type { Hub } from './hub';
import { Reservation } from './reservation';
import type { SharedVehicle } from './shared-vehicle';
import type { Student } from './student';

/** Đặt xe dùng chung – UC04. Xe được giữ 15 phút. */
export class VehicleReservation extends Reservation {
  constructor(
    reservationId: string,
    student: Student,
    hub: Hub,
    private readonly vehicle: SharedVehicle,
    createdAt: Date,
    private readonly holdMinutes: number = SystemConfig.HOLD_DURATION_MINUTES,
  ) {
    super(reservationId, student, hub, createdAt, addMinutes(createdAt, holdMinutes), ReservationStatus.ACTIVE);
  }

  getVehicle(): SharedVehicle {
    return this.vehicle;
  }

  getHoldMinutes(): number {
    return this.holdMinutes;
  }

  protected releaseHeldResource(): void {
    if (this.vehicle.getStatus() === 'RESERVED') {
      this.vehicle.releaseToHub(this.getHub(), SystemConfig.MIN_RENTAL_BATTERY_PCT);
    }
  }

  /** Sinh viên đã nhận xe theo đơn (UC07 Alt 2). */
  fulfill(): void {
    this.status = ReservationStatus.FULFILLED;
  }

  /** AUTO-05: quá 15 phút giữ xe. */
  expire(): void {
    if (!this.isActive()) return;
    this.releaseHeldResource();
    this.status = ReservationStatus.EXPIRED;
  }

  getResourceLabel(): string {
    return this.vehicle.getVehicleId();
  }
}
