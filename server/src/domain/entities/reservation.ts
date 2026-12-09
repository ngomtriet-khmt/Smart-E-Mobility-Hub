import { ReservationStatus } from '../enums';
import type { Hub } from './hub';
import type { Student } from './student';

/** Đặt trước tài nguyên – UC03 (use case trừu tượng). */
export abstract class Reservation {
  constructor(
    private readonly reservationId: string,
    private readonly student: Student,
    private readonly hub: Hub,
    private readonly createdAt: Date,
    protected expiresAt: Date,
    protected status: ReservationStatus,
  ) {}

  getReservationId(): string {
    return this.reservationId;
  }

  getStudent(): Student {
    return this.student;
  }

  getHub(): Hub {
    return this.hub;
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getExpiresAt(): Date {
    return this.expiresAt;
  }

  getStatus(): ReservationStatus {
    return this.status;
  }

  isActive(): boolean {
    return [ReservationStatus.ACTIVE, ReservationStatus.PENDING_APPROVAL, ReservationStatus.APPROVED].includes(this.status);
  }

  isExpired(currentTime: Date): boolean {
    return this.isActive() && currentTime.getTime() > this.expiresAt.getTime();
  }

  /** Hủy đơn và giải phóng tài nguyên đang giữ. */
  cancel(): void {
    if (!this.isActive()) return;
    this.releaseHeldResource();
    this.status = ReservationStatus.CANCELLED;
  }

  /** Mỗi loại đơn tự giải phóng loại tài nguyên mà nó giữ. */
  protected abstract releaseHeldResource(): void;

  abstract fulfill(): void;

  abstract expire(): void;

  abstract getResourceLabel(): string;
}
