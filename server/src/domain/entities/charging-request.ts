import { addMinutes } from '../../common/util/time.util';
import { ReservationStatus } from '../enums';
import { SystemConfig, TimeSlot } from '../valueobjects';
import type { ChargingPoint } from './charging-point';
import type { Hub } from './hub';
import type { PrivateVehicle } from './private-vehicle';
import { Reservation } from './reservation';
import type { Student } from './student';

/** Đăng ký lịch sạc cho xe cá nhân – UC06. Cổng sạc cụ thể được phân bổ khi lịch được phê duyệt (UC16). */
export class ChargingRequest extends Reservation {
  private assignedPoint: ChargingPoint | null = null;

  constructor(
    reservationId: string,
    student: Student,
    hub: Hub,
    private readonly privateVehicle: PrivateVehicle,
    private readonly requestedDate: string,
    private readonly timeSlot: TimeSlot,
    createdAt: Date,
  ) {
    super(
      reservationId,
      student,
      hub,
      createdAt,
      addMinutes(timeSlot.getStartTime(), SystemConfig.HOLD_DURATION_MINUTES),
      ReservationStatus.PENDING_APPROVAL,
    );
  }

  getPrivateVehicle(): PrivateVehicle {
    return this.privateVehicle;
  }

  getRequestedDate(): string {
    return this.requestedDate;
  }

  getTimeSlot(): TimeSlot {
    return this.timeSlot;
  }

  getAssignedPoint(): ChargingPoint | null {
    return this.assignedPoint;
  }

  /** UC16: lịch sạc được phê duyệt, cổng sạc được phân bổ. */
  approve(point: ChargingPoint): void {
    this.assignedPoint = point;
    this.status = ReservationStatus.APPROVED;
  }

  reject(): void {
    this.assignedPoint = null;
    this.status = ReservationStatus.CANCELLED;
  }

  protected releaseHeldResource(): void {
    this.assignedPoint = null;
  }

  /** Xe đã cắm sạc trong khung giờ. */
  fulfill(): void {
    this.status = ReservationStatus.FULFILLED;
  }

  /** AUTO-05: xe không cắm sạc trong 15 phút đầu khung giờ. */
  expire(): void {
    if (!this.isActive()) return;
    this.releaseHeldResource();
    this.status = ReservationStatus.EXPIRED;
  }

  getResourceLabel(): string {
    return this.assignedPoint?.getPointCode() ?? 'Chờ phân bổ';
  }
}
