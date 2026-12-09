import { PriorityLevel, TransferStatus } from '../enums';
import type { Alert } from './alert';
import type { FieldStaff } from './field-staff';
import type { Hub } from './hub';
import type { SharedVehicle } from './shared-vehicle';

/** Yêu cầu điều chuyển phương tiện – UC15. */
export class TransferRequest {
  private status: TransferStatus = TransferStatus.PENDING;
  private completedAt: Date | null = null;
  /** Xe đã được IoT xác nhận tại Hub đích. */
  private movedVehicleIds: string[] = [];

  constructor(
    private readonly requestId: string,
    private readonly sourceHub: Hub,
    private readonly targetHub: Hub,
    /** Aggregation: TransferRequest ◇— SharedVehicle. */
    private readonly vehicles: SharedVehicle[],
    private readonly priority: PriorityLevel,
    private readonly assignedStaff: FieldStaff,
    private readonly relatedAlert: Alert | null,
    private readonly createdAt: Date,
  ) {
    if (vehicles.length === 0) throw new Error('Yêu cầu điều chuyển cần ít nhất một xe');
  }

  getRequestId(): string {
    return this.requestId;
  }

  getSourceHub(): Hub {
    return this.sourceHub;
  }

  getTargetHub(): Hub {
    return this.targetHub;
  }

  getVehicles(): SharedVehicle[] {
    return [...this.vehicles];
  }

  getPriority(): PriorityLevel {
    return this.priority;
  }

  getAssignedStaff(): FieldStaff {
    return this.assignedStaff;
  }

  getRelatedAlert(): Alert | null {
    return this.relatedAlert;
  }

  getStatus(): TransferStatus {
    return this.status;
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getCompletedAt(): Date | null {
    return this.completedAt;
  }

  getMovedVehicleIds(): string[] {
    return [...this.movedVehicleIds];
  }

  recordMoved(vehicleId: string): void {
    if (!this.movedVehicleIds.includes(vehicleId)) this.movedVehicleIds.push(vehicleId);
  }

  complete(completedAt: Date): void {
    this.status = TransferStatus.COMPLETED;
    this.completedAt = completedAt;
  }

  markPartialOrFailed(completedAt: Date = new Date()): void {
    this.status = TransferStatus.PARTIAL_OR_FAILED;
    this.completedAt = completedAt;
  }

  cancel(): void {
    this.status = TransferStatus.CANCELLED;
  }

  isPending(): boolean {
    return this.status === TransferStatus.PENDING;
  }
}
