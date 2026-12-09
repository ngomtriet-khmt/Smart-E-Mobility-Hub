import { ChargingTaskStatus, PriorityLevel } from '../enums';
import { TimeSlot } from '../valueobjects';
import type { ChargingPoint } from './charging-point';
import type { ChargingRequest } from './charging-request';
import type { Hub } from './hub';
import type { Vehicle } from './vehicle';

/** Một lượt sạc trong lịch – thành phần của ChargingSchedule (UC16). */
export class ChargingTask {
  private status: ChargingTaskStatus;

  constructor(
    private readonly taskId: string,
    private readonly vehicle: Vehicle,
    private readonly hub: Hub,
    private assignedPoint: ChargingPoint,
    private timeSlot: TimeSlot,
    private priority: PriorityLevel,
    private priorityReason: string,
    private readonly sourceRequest: ChargingRequest | null,
  ) {
    this.status = sourceRequest ? ChargingTaskStatus.PENDING_APPROVAL : ChargingTaskStatus.PROPOSED;
  }

  getTaskId(): string {
    return this.taskId;
  }

  getVehicle(): Vehicle {
    return this.vehicle;
  }

  getHub(): Hub {
    return this.hub;
  }

  getAssignedPoint(): ChargingPoint {
    return this.assignedPoint;
  }

  getTimeSlot(): TimeSlot {
    return this.timeSlot;
  }

  getPriority(): PriorityLevel {
    return this.priority;
  }

  getPriorityReason(): string {
    return this.priorityReason;
  }

  getSourceRequest(): ChargingRequest | null {
    return this.sourceRequest;
  }

  getStatus(): ChargingTaskStatus {
    return this.status;
  }

  adjust(newSlot: TimeSlot, newPoint: ChargingPoint, newPriority: PriorityLevel, reason?: string): void {
    this.timeSlot = newSlot;
    this.assignedPoint = newPoint;
    this.priority = newPriority;
    if (reason) this.priorityReason = reason;
    this.status = ChargingTaskStatus.ADJUSTED;
  }

  markConflict(): void {
    this.status = ChargingTaskStatus.CONFLICT;
  }

  markApproved(): void {
    this.status = ChargingTaskStatus.APPROVED;
  }

  /** Tạo bản sao để điều chỉnh thử (UC16 Alt 2) mà không đụng lịch đang hiển thị. */
  clone(): ChargingTask {
    const copy = new ChargingTask(
      this.taskId,
      this.vehicle,
      this.hub,
      this.assignedPoint,
      this.timeSlot,
      this.priority,
      this.priorityReason,
      this.sourceRequest,
    );
    copy.status = this.status;
    return copy;
  }
}
