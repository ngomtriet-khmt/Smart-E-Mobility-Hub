import type { ChargingQueueItem, ChargingRequest, ChargingSchedule, Hub, SharedVehicle } from '../../domain/entities';
import type { TimeSlot } from '../../domain/valueobjects';

/** Ngữ cảnh bổ sung cho thuật toán: xe có đơn đặt sắp tới (AUTO-02). */
export interface SchedulingContext {
  upcomingBookings: Map<string, Date>;
  lowBatteryCandidates: SharedVehicle[];
}

/** Mẫu Strategy cho lập lịch sạc thông minh (AUTO-02, UC16, AD-10). */
export interface IChargingScheduler {
  generateSchedule(
    shiftDate: string,
    shiftWindow: TimeSlot,
    hubs: Hub[],
    queueItems: ChargingQueueItem[],
    requests: ChargingRequest[],
    context?: SchedulingContext,
  ): ChargingSchedule;
}
