import { ChargingPoint, ChargingQueueItem, ChargingRequest, ChargingSchedule, ChargingTask, Hub, Vehicle } from '../../domain/entities';
import { PriorityLevel, VehicleType } from '../../domain/enums';
import { TimeSlot } from '../../domain/valueobjects';
import { addMinutes, formatHm } from '../../common/util/time.util';
import type { IChargingScheduler, SchedulingContext } from '../interfaces';

interface Candidate {
  vehicle: Vehicle;
  hub: Hub;
  priority: PriorityLevel;
  reason: string;
  fixedSlot: TimeSlot | null;
  request: ChargingRequest | null;
  durationMinutes: number;
}

const PRIORITY_SCORE: Record<PriorityLevel, number> = {
  [PriorityLevel.URGENT]: 4,
  [PriorityLevel.HIGH]: 3,
  [PriorityLevel.NORMAL]: 2,
  [PriorityLevel.LOW]: 1,
};

/**
 * Hiện thực IChargingScheduler (AUTO-02): ưu tiên xe pin thấp hoặc có đơn đặt sắp tới,
 * giữ nguyên khung giờ sinh viên đã đăng ký (UC06), xếp tham lam vào cổng sạc trống sớm nhất.
 */
export class PriorityChargingScheduler implements IChargingScheduler {
  private static readonly STEP_MINUTES = 15;

  constructor(
    private readonly lowBatteryThresholdPct: number = 20.0,
    private readonly upcomingBookingBoost: number = 50,
  ) {}

  generateSchedule(
    shiftDate: string,
    shiftWindow: TimeSlot,
    hubs: Hub[],
    queueItems: ChargingQueueItem[],
    requests: ChargingRequest[],
    context: SchedulingContext = { upcomingBookings: new Map(), lowBatteryCandidates: [] },
  ): ChargingSchedule {
    const schedule = new ChargingSchedule(`CS-${shiftDate}-${formatHm(shiftWindow.getStartTime()).replace(':', '')}`, shiftDate, shiftWindow, new Date());
    const candidates = this.collectCandidates(hubs, queueItems, requests, context, shiftWindow);
    const booked = new Map<ChargingPoint, TimeSlot[]>();

    for (const c of candidates) {
      const placement = c.fixedSlot
        ? this.findPointForSlot(c.hub, c.fixedSlot, booked)
        : this.findEarliestPlacement(c.hub, shiftWindow, c.durationMinutes, booked);
      if (!placement) continue;
      const list = booked.get(placement.point) ?? [];
      list.push(placement.slot);
      booked.set(placement.point, list);
      schedule.addTask(
        new ChargingTask(
          `T-${c.vehicle.getVehicleId()}`,
          c.vehicle,
          c.hub,
          placement.point,
          placement.slot,
          c.priority,
          c.reason,
          c.request,
        ),
      );
    }
    return schedule;
  }

  private collectCandidates(
    hubs: Hub[],
    queueItems: ChargingQueueItem[],
    requests: ChargingRequest[],
    context: SchedulingContext,
    window: TimeSlot,
  ): Candidate[] {
    const hubOf = (v: { getCurrentHub?: () => Hub | null }) => (v.getCurrentHub ? v.getCurrentHub() : null);
    const result: Candidate[] = [];
    const seen = new Set<string>();

    // 1. Đăng ký của sinh viên (UC06): giữ đúng khung giờ.
    for (const r of requests) {
      if (!r.getTimeSlot().overlapsWith(window)) continue;
      const v = r.getPrivateVehicle();
      seen.add(v.getVehicleId());
      result.push({
        vehicle: v,
        hub: r.getHub(),
        priority: PriorityLevel.NORMAL,
        reason: 'Lịch sinh viên đã đăng ký · giữ đúng khung giờ',
        fixedSlot: r.getTimeSlot(),
        request: r,
        durationMinutes: r.getTimeSlot().durationMinutes(),
      });
    }

    // 2. Hàng đợi sạc của Hub (AUTO-06) và xe pin thấp có đơn sắp tới.
    const dynamic: Candidate[] = [];
    for (const q of queueItems) {
      const v = q.getVehicle();
      const hub = hubOf(v);
      if (!hub || seen.has(v.getVehicleId())) continue;
      seen.add(v.getVehicleId());
      const booking = context.upcomingBookings.get(v.getVehicleId());
      const priority = this.determinePriority(v.getBatteryLevel(), !!booking);
      const reasons = [v.isLowBattery(this.lowBatteryThresholdPct) ? `Pin dưới ${this.lowBatteryThresholdPct}%` : 'Pin thấp'];
      reasons.push(booking ? `có đơn đặt xe lúc ${formatHm(booking)}` : 'chuyển từ hàng đợi sạc');
      if (hub.getVehicleAvailabilityRate() <= 0.1) reasons.push('Hub đang thiếu xe khả dụng');
      dynamic.push({ vehicle: v, hub, priority, reason: reasons.join(' · '), fixedSlot: null, request: null, durationMinutes: this.durationFor(v) });
    }
    for (const v of context.lowBatteryCandidates) {
      const hub = hubOf(v);
      if (!hub || seen.has(v.getVehicleId())) continue;
      seen.add(v.getVehicleId());
      const booking = context.upcomingBookings.get(v.getVehicleId());
      dynamic.push({
        vehicle: v,
        hub,
        priority: this.determinePriority(v.getBatteryLevel(), !!booking),
        reason: booking ? `Có đơn đặt xe lúc ${formatHm(booking)}` : 'Sạc bổ sung ngoài giờ cao điểm',
        fixedSlot: null,
        request: null,
        durationMinutes: this.durationFor(v),
      });
    }

    dynamic.sort((a, b) => this.score(b) - this.score(a) || a.vehicle.getBatteryLevel() - b.vehicle.getBatteryLevel());
    return [...result, ...dynamic];
  }

  private score(c: Candidate): number {
    return PRIORITY_SCORE[c.priority] * 100 + (100 - c.vehicle.getBatteryLevel()) / 10;
  }

  private durationFor(v: Vehicle): number {
    return v.getVehicleType() === VehicleType.E_BIKE ? 45 : 60;
  }

  /** Pin dưới ngưỡng → Cao. Có đơn sắp tới thì cộng điểm (upcomingBookingBoost). Còn lại → Thấp. */
  private determinePriority(batteryPct: number, hasUpcomingBooking: boolean): PriorityLevel {
    let score = 0;
    if (batteryPct < this.lowBatteryThresholdPct) score += 100;
    else score += Math.max(0, 60 - batteryPct);
    if (hasUpcomingBooking) score += this.upcomingBookingBoost;
    if (score >= 140) return PriorityLevel.URGENT;
    if (score >= 100) return PriorityLevel.HIGH;
    if (score >= 50) return PriorityLevel.NORMAL;
    return PriorityLevel.LOW;
  }

  private isPointFree(point: ChargingPoint, slot: TimeSlot, booked: Map<ChargingPoint, TimeSlot[]>): boolean {
    return point.isOperational() && !(booked.get(point) ?? []).some((s) => s.overlapsWith(slot));
  }

  private findPointForSlot(hub: Hub, slot: TimeSlot, booked: Map<ChargingPoint, TimeSlot[]>) {
    const point = hub.getOperationalChargingPoints().find((p) => this.isPointFree(p, slot, booked));
    return point ? { point, slot } : null;
  }

  private findEarliestPlacement(hub: Hub, window: TimeSlot, duration: number, booked: Map<ChargingPoint, TimeSlot[]>) {
    const step = PriorityChargingScheduler.STEP_MINUTES;
    for (let start = window.getStartTime(); addMinutes(start, duration) <= window.getEndTime(); start = addMinutes(start, step)) {
      const slot = new TimeSlot(start, addMinutes(start, duration));
      const point = hub.getOperationalChargingPoints().find((p) => this.isPointFree(p, slot, booked));
      if (point) return { point, slot };
    }
    return null;
  }
}
