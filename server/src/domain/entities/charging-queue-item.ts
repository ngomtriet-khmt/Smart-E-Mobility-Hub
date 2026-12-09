import { PriorityLevel } from '../enums';
import type { SharedVehicle } from './shared-vehicle';

/** Phần tử hàng đợi sạc của Hub – AUTO-06. */
export class ChargingQueueItem {
  private assigned = false;

  constructor(
    private readonly queueItemId: string,
    private readonly vehicle: SharedVehicle,
    private readonly priority: PriorityLevel,
    private readonly enqueuedAt: Date,
  ) {}

  getQueueItemId(): string {
    return this.queueItemId;
  }

  getVehicle(): SharedVehicle {
    return this.vehicle;
  }

  getPriority(): PriorityLevel {
    return this.priority;
  }

  getEnqueuedAt(): Date {
    return this.enqueuedAt;
  }

  isAssigned(): boolean {
    return this.assigned;
  }

  markAssigned(): void {
    this.assigned = true;
  }
}
