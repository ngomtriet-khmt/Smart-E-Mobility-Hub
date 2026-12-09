import { addMinutes } from '../../common/util/time.util';
import { ReservationStatus } from '../enums';
import { SystemConfig } from '../valueobjects';
import type { Hub } from './hub';
import type { ParkingSlot } from './parking-slot';
import type { PrivateVehicle } from './private-vehicle';
import { Reservation } from './reservation';
import type { Student } from './student';

/** Đặt chỗ đỗ cho xe cá nhân – UC05. Giữ thêm 15 phút kể từ giờ hẹn. */
export class ParkingReservation extends Reservation {
  private parkingSlot: ParkingSlot | null = null;

  constructor(
    reservationId: string,
    student: Student,
    hub: Hub,
    private readonly privateVehicle: PrivateVehicle | null,
    private readonly arrivalTime: Date,
    createdAt: Date,
    private readonly holdMinutes: number = SystemConfig.HOLD_DURATION_MINUTES,
  ) {
    super(reservationId, student, hub, createdAt, addMinutes(arrivalTime, holdMinutes), ReservationStatus.ACTIVE);
  }

  assignSlot(slot: ParkingSlot): void {
    this.parkingSlot = slot;
  }

  getParkingSlot(): ParkingSlot | null {
    return this.parkingSlot;
  }

  getPrivateVehicle(): PrivateVehicle | null {
    return this.privateVehicle;
  }

  getArrivalTime(): Date {
    return this.arrivalTime;
  }

  protected releaseHeldResource(): void {
    if (this.parkingSlot) this.getHub().releaseParkingSlot(this.parkingSlot.getSlotId());
  }

  /** Sinh viên đã đỗ xe vào chỗ được giữ. */
  fulfill(): void {
    if (this.parkingSlot) this.parkingSlot.occupy(this.privateVehicle?.getVehicleId() ?? this.getReservationId());
    this.status = ReservationStatus.FULFILLED;
  }

  /** AUTO-05: quá 15 phút kể từ giờ hẹn. */
  expire(): void {
    if (!this.isActive()) return;
    this.releaseHeldResource();
    this.status = ReservationStatus.EXPIRED;
  }

  getResourceLabel(): string {
    return this.parkingSlot?.getSlotCode() ?? '—';
  }
}
