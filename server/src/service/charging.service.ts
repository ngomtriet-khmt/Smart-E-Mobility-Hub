import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../common/util/clock';
import { addMinutes, atTime, startOfNextHour, toDateKey } from '../common/util/time.util';
import { ChargingQueueItem, ChargingSchedule, Hub, Operator, SharedVehicle } from '../domain/entities';
import { ChargingTaskStatus, PriorityLevel, ScheduleStatus, SharedVehicleStatus } from '../domain/enums';
import { SystemConfig, TimeSlot, ValidationResult } from '../domain/valueobjects';
import { HubService } from './hub.service';
import type { IChargingScheduler } from './interfaces';
import type { IPushChannel } from './port';
import { ReservationService } from './reservation.service';
import { CHARGING_SCHEDULER, PUSH_CHANNEL } from './tokens';

export interface ScheduleAdjustment {
  taskId: string;
  startTime: Date;
  endTime: Date;
  pointId: string;
  priority: PriorityLevel;
}

export interface AdjustmentFlag {
  hubId: string;
  pointId: string;
  at: Date;
}

/** Lập lịch sạc thông minh – UC06, UC08, UC14, UC16, UC21 + AUTO-02, AUTO-06. */
@Injectable()
export class ChargingService {
  private currentActiveSchedule: ChargingSchedule | null = null;
  private proposedSchedule: ChargingSchedule | null = null;
  /** Ảnh chụp trạng thái tài nguyên lúc đề xuất lịch, dùng phát hiện UC16 Exception 1. */
  private proposedFingerprint = new Map<string, string>();
  private adjustmentFlags: AdjustmentFlag[] = [];
  /** Công tắc demo cho UC16 Exception 3 (lỗi khi lưu lịch). */
  private simulateSaveFailure = false;

  constructor(
    @Inject(CHARGING_SCHEDULER) private readonly scheduler: IChargingScheduler,
    private readonly hubService: HubService,
    private readonly reservationService: ReservationService,
    @Inject(PUSH_CHANNEL) private readonly push: IPushChannel,
  ) {
    this.reservationService.setScheduledOccupancyProvider((hub, slot) => this.countScheduledTasks(hub, slot));
  }

  /**
   * Lượt sạc của xe dùng chung trong lịch hiện hành đang chiếm cổng ở khung giờ này.
   * Lượt sạc phục vụ đăng ký của sinh viên đã được tính qua đăng ký nên không cộng lại.
   */
  private countScheduledTasks(hub: Hub, slot: TimeSlot): number {
    if (!this.currentActiveSchedule) return 0;
    const points = new Set<string>();
    for (const task of this.currentActiveSchedule.getTasks()) {
      if (task.getHub() !== hub || task.getSourceRequest() || task.getStatus() === ChargingTaskStatus.COMPLETED) continue;
      if (!task.getAssignedPoint().isOperational()) continue;
      if (task.getTimeSlot().overlapsWith(slot)) points.add(task.getAssignedPoint().getPointId());
    }
    return points.size;
  }

  // ------------------------------------------------------------------ UC06
  /** Các khung giờ còn suất sạc của Hub trong ngày (07:00–22:00, mỗi khung 60 phút). */
  getAvailableTimeSlots(hubId: string, date: string): TimeSlot[] {
    const hub = this.hubService.getHubById(hubId);
    if (!hub) return [];
    const earliest = addMinutes(Clock.now(), 15);
    const slots: TimeSlot[] = [];
    for (let h = 7; h < 22; h++) {
      const start = atTime(date, `${String(h).padStart(2, '0')}:00`);
      const slot = new TimeSlot(start, addMinutes(start, 60));
      if (start < earliest) continue;
      if (this.countAvailablePoints(hub, slot) > 0) slots.push(slot);
    }
    return slots;
  }

  countAvailablePoints(hub: Hub, slot: TimeSlot): number {
    return Math.max(0, this.reservationService.countFreePointsForSlot(hub, slot));
  }

  // ------------------------------------------------------------------ AUTO-06
  enqueueLowBatteryVehicle(vehicle: SharedVehicle, hub: Hub): ChargingQueueItem {
    const priority = vehicle.getBatteryLevel() < 10 ? PriorityLevel.HIGH : PriorityLevel.NORMAL;
    return hub.enqueueForCharging(vehicle, priority, Clock.now());
  }

  // ------------------------------------------------------------------ AUTO-02 / UC16
  /** Ca sạc kế tiếp: từ đầu giờ tới gần nhất, kéo dài 3 giờ. */
  getNextShift(): { shiftDate: string; shiftWindow: TimeSlot } {
    const start = startOfNextHour(Clock.now());
    return { shiftDate: toDateKey(start), shiftWindow: new TimeSlot(start, addMinutes(start, 180)) };
  }

  generateProposedSchedule(shiftDate?: string, shiftWindow?: TimeSlot): ChargingSchedule | null {
    const shift = shiftDate && shiftWindow ? { shiftDate, shiftWindow } : this.getNextShift();
    const hubs = this.hubService.getAllHubs();
    // Xe đã có lượt sạc trong lịch hiện hành (chưa hoàn thành) không được đề xuất lặp lại.
    const scheduled = new Set(
      (this.currentActiveSchedule?.getTasks() ?? [])
        .filter((t) => t.getStatus() !== ChargingTaskStatus.COMPLETED)
        .map((t) => t.getVehicle()),
    );
    const queueItems = hubs
      .flatMap((h) => h.getPendingChargingQueue())
      .filter((q) => q.getVehicle().getStatus() === SharedVehicleStatus.NEEDS_CHARGING && !scheduled.has(q.getVehicle()));
    const requests = this.reservationService
      .getPendingChargingRequests()
      .filter((r) => r.getTimeSlot().overlapsWith(shift.shiftWindow));
    const lowBatteryCandidates = hubs
      .flatMap((h) => h.getVehicles())
      .filter((v) => v.getStatus() === SharedVehicleStatus.AVAILABLE && v.getBatteryLevel() < 50 && !scheduled.has(v))
      .sort((a, b) => a.getBatteryLevel() - b.getBatteryLevel())
      .slice(0, 3);
    // Xe đang chờ sạc nhưng chưa vào hàng đợi (ví dụ dữ liệu khởi tạo) cũng được xét.
    const queued = new Set(queueItems.map((q) => q.getVehicle()));
    for (const hub of hubs) {
      for (const v of hub.getVehicles()) {
        if (v.getStatus() === SharedVehicleStatus.NEEDS_CHARGING && !queued.has(v) && !scheduled.has(v)) {
          queueItems.push(hub.enqueueForCharging(v, PriorityLevel.HIGH, Clock.now()));
        }
      }
    }

    const schedule = this.scheduler.generateSchedule(shift.shiftDate, shift.shiftWindow, hubs, queueItems, requests, {
      upcomingBookings: this.reservationService.getUpcomingVehicleBookings(),
      lowBatteryCandidates,
    });
    this.proposedSchedule = schedule.getTasks().length > 0 ? schedule : null;
    this.proposedFingerprint = this.fingerprint(schedule);
    this.adjustmentFlags = [];
    this.push.publish('charging:update', { reason: 'PROPOSED', at: Clock.now() }, 'operators');
    return this.proposedSchedule;
  }

  getProposedSchedule(): ChargingSchedule | null {
    return this.proposedSchedule;
  }

  /** UC16 Alt 2: áp dụng thử các điều chỉnh trên bản sao, chỉ thay lịch đề xuất khi hợp lệ (bước 5d, 5d1). */
  applyAdjustments(adjustments: ScheduleAdjustment[]): { result: ValidationResult; schedule: ChargingSchedule } {
    const current = this.proposedSchedule;
    if (!current) {
      const r = ValidationResult.ok();
      r.addError('Không có lịch đề xuất để điều chỉnh.');
      return { result: r, schedule: new ChargingSchedule('EMPTY', '', this.getNextShift().shiftWindow, Clock.now()) };
    }
    const draft = current.cloneForAdjustment();
    const result = ValidationResult.ok();
    for (const a of adjustments) {
      const task = draft.findTask(a.taskId);
      if (!task) {
        result.addError(`Không tìm thấy lượt sạc ${a.taskId}.`, a.taskId);
        continue;
      }
      const point = task.getHub().findChargingPointById(a.pointId);
      if (!point) {
        result.addError(`Cổng sạc ${a.pointId} không thuộc ${task.getHub().getName()}.`, a.taskId);
        continue;
      }
      if (!(a.startTime < a.endTime)) {
        result.addError(`Khung giờ của ${task.getVehicle().getVehicleId()} không hợp lệ.`, a.taskId);
        continue;
      }
      draft.updateTask(a.taskId, new TimeSlot(a.startTime, a.endTime), point, a.priority);
    }
    if (!result.isValid()) return { result, schedule: draft };

    const validation = this.validateAdjustedSchedule(draft);
    if (!validation.isValid()) return { result: validation, schedule: draft };

    draft.markAdjusted();
    this.proposedSchedule = draft;
    this.push.publish('charging:update', { reason: 'ADJUSTED', at: Clock.now() }, 'operators');
    return { result: validation, schedule: draft };
  }

  /** Kiểm tra trùng cổng sạc, cổng lỗi và khung giờ ngoài ca (UC16 bước 5d). */
  validateAdjustedSchedule(schedule: ChargingSchedule): ValidationResult {
    const result = ValidationResult.ok();
    const window = schedule.getShiftWindow();
    for (const task of schedule.getTasks()) {
      const label = task.getVehicle().getVehicleId();
      const point = task.getAssignedPoint();
      const slot = task.getTimeSlot();
      if (!point.isOperational()) {
        task.markConflict();
        result.addError(`${point.getPointCode()} tại ${task.getHub().getName()} đang lỗi, không thể phân cho ${label}.`, task.getTaskId());
        continue;
      }
      if (slot.getStartTime() < window.getStartTime() || slot.getEndTime() > window.getEndTime()) {
        task.markConflict();
        result.addError(`Khung giờ của ${label} nằm ngoài ca sạc.`, task.getTaskId());
        continue;
      }
      const conflict = schedule.findConflictingTask(task);
      if (conflict && task.getStatus() === ChargingTaskStatus.ADJUSTED) {
        task.markConflict();
        result.addError(
          `${point.getPointCode()} tại ${task.getHub().getName()} đã được phân cho ${conflict.getVehicle().getVehicleId()} trong khung giờ trùng. Chọn cổng sạc hoặc khung giờ khác.`,
          task.getTaskId(),
        );
      }
    }
    return result;
  }

  /** UC16 bước 6–7: kiểm tra lại trạng thái phương tiện và cổng sạc trước khi phê duyệt. */
  verifyResourcesBeforeApproval(schedule: ChargingSchedule): ValidationResult {
    const result = ValidationResult.ok();
    const now = Clock.now();
    const staleHubs = new Set(
      schedule
        .getTasks()
        .map((t) => t.getHub())
        .filter((h) => h.isDataStale(now, SystemConfig.STALE_TELEMETRY_SECONDS))
        .map((h) => h.getName()),
    );
    if (staleHubs.size > 0) {
      result.addError(`MISSING_DATA: Không lấy được dữ liệu mức pin và cổng sạc của ${[...staleHubs].join(', ')}.`);
      return result;
    }
    const current = this.fingerprint(schedule);
    const changed: string[] = [];
    for (const [key, value] of current) {
      const before = this.proposedFingerprint.get(key);
      if (before !== undefined && before !== value) changed.push(key.split(':')[1]);
    }
    if (changed.length > 0) {
      result.addError(`RESOURCE_CHANGED: Trạng thái đã thay đổi: ${[...new Set(changed)].join(', ')}.`);
    }
    return result;
  }

  approveAndSaveSchedule(schedule: ChargingSchedule, operator: Operator): boolean {
    if (this.simulateSaveFailure) return false;
    schedule.approve(operator, Clock.now());
    for (const task of schedule.getTasks()) {
      task.getSourceRequest()?.approve(task.getAssignedPoint());
      const vehicle = task.getVehicle();
      if (vehicle instanceof SharedVehicle) {
        const hub = vehicle.getCurrentHub();
        hub?.getPendingChargingQueue().find((q) => q.getVehicle() === vehicle)?.markAssigned();
      }
    }
    this.currentActiveSchedule = schedule;
    this.proposedSchedule = null;
    this.proposedFingerprint.clear();
    this.adjustmentFlags = [];
    this.push.publish('charging:update', { reason: 'APPROVED', at: Clock.now() }, 'operators');
    return true;
  }

  /** UC14 Alt 3: cổng sạc lỗi làm lịch cần điều chỉnh. */
  flagScheduleAdjustmentNeeded(hubId: string, pointId: string): void {
    this.adjustmentFlags.push({ hubId, pointId, at: Clock.now() });
    for (const schedule of [this.proposedSchedule, this.currentActiveSchedule]) {
      schedule?.getTasks().filter((t) => t.getHub().getHubId() === hubId && t.getAssignedPoint().getPointId() === pointId).forEach((t) => t.markConflict());
    }
    this.push.publish('charging:update', { reason: 'FLAGGED', hubId, pointId, at: Clock.now() }, 'operators');
  }

  getAdjustmentFlags(): AdjustmentFlag[] {
    return [...this.adjustmentFlags];
  }

  /** UC21: tạm dừng sạc các xe đã đủ pin (> 60%) để đưa về Sẵn sàng. */
  pauseNonUrgentChargingTasks(hubId: string, count: number): number {
    const hub = this.hubService.getHubById(hubId);
    if (!hub) return 0;
    const charging = hub
      .getVehicles()
      .filter((v) => v.getStatus() === SharedVehicleStatus.CHARGING && v.getBatteryLevel() > 60)
      .sort((a, b) => b.getBatteryLevel() - a.getBatteryLevel())
      .slice(0, count);
    for (const v of charging) {
      hub.getChargingPoints().find((p) => p.getCurrentVehicleId() === v.getVehicleId())?.finishCharging();
      v.releaseToHub(hub, SystemConfig.MIN_RENTAL_BATTERY_PCT);
    }
    return charging.length;
  }

  /** Khi tới giờ của lượt sạc đã duyệt, xe cần sạc được cắm vào cổng (hỗ trợ AUTO-02). */
  startDueChargingTasks(now: Date): number {
    if (!this.currentActiveSchedule) return 0;
    let started = 0;
    for (const task of this.currentActiveSchedule.getTasks()) {
      const v = task.getVehicle();
      const point = task.getAssignedPoint();
      const slot = task.getTimeSlot();
      if (!(v instanceof SharedVehicle) || slot.getStartTime() > now || slot.getEndTime() < now) continue;
      if (v.getStatus() === SharedVehicleStatus.NEEDS_CHARGING && point.isFree()) {
        v.startCharging();
        point.startCharging(v.getVehicleId());
        started++;
      }
    }
    return started;
  }

  getCurrentActiveSchedule(): ChargingSchedule | null {
    return this.currentActiveSchedule;
  }

  isProposedPristine(): boolean {
    return !this.proposedSchedule || this.proposedSchedule.getStatus() === ScheduleStatus.PROPOSED;
  }

  setSaveFailureSimulation(enabled: boolean): void {
    this.simulateSaveFailure = enabled;
  }

  isSaveFailureSimulated(): boolean {
    return this.simulateSaveFailure;
  }

  reset(): void {
    this.currentActiveSchedule = null;
    this.proposedSchedule = null;
    this.proposedFingerprint.clear();
    this.adjustmentFlags = [];
  }

  private fingerprint(schedule: ChargingSchedule): Map<string, string> {
    const map = new Map<string, string>();
    for (const t of schedule.getTasks()) {
      const v = t.getVehicle();
      if (v instanceof SharedVehicle) map.set(`vehicle:${v.getVehicleId()}`, `${v.getStatus()}@${v.getCurrentHub()?.getHubId() ?? '-'}`);
      const p = t.getAssignedPoint();
      map.set(`point:${p.getPointCode()} (${t.getHub().getName()})`, p.isOperational() ? 'OK' : 'FAULTY');
    }
    return map;
  }
}
