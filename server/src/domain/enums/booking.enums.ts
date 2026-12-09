/** UC03–UC07, UC16, AUTO-05: trạng thái đơn đặt trước. */
export enum ReservationStatus {
  ACTIVE = 'ACTIVE',
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  FULFILLED = 'FULFILLED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

/** UC07, UC08: trạng thái phiên thuê. */
export enum RentalStatus {
  ONGOING = 'ONGOING',
  COMPLETED = 'COMPLETED',
}

/** Sequence diagram UC03–UC06: kết quả giữ tài nguyên. */
export enum AllocationStatus {
  SUCCESS = 'SUCCESS',
  UNAVAILABLE = 'UNAVAILABLE',
  UNVERIFIED = 'UNVERIFIED',
}
