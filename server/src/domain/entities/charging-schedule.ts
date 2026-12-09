import { ChargingTaskStatus, PriorityLevel, ScheduleStatus } from '../enums';
import { TimeSlot } from '../valueobjects';
import type { ChargingPoint } from './charging-point';
import type { ChargingTask } from './charging-task';
import type { Operator } from './operator';

/** Lịch sạc cho một ca – UC16, AUTO-02. */
export class ChargingSchedule {
  private status: ScheduleStatus = ScheduleStatus.PROPOSED;
  /** Composition: ChargingSchedule ◆— ChargingTask. */
  private tasks: ChargingTask[] = [];
  private approvedBy: Operator | null = null;
  private approvedAt: Date | null = null;

  constructor(
    private readonly scheduleId: string,
    private readonly shiftDate: string,
    private readonly shiftWindow: TimeSlot,
    private readonly generatedAt: Date,
  ) {}

  getScheduleId(): string {
    return this.scheduleId;
  }

  getShiftDate(): string {
    return this.shiftDate;
  }

  getShiftWindow(): TimeSlot {
    return this.shiftWindow;
  }

  getGeneratedAt(): Date {
    return this.generatedAt;
  }

  getStatus(): ScheduleStatus {
    return this.status;
  }

  getTasks(): ChargingTask[] {
    return [...this.tasks];
  }

  getApprovedBy(): Operator | null {
    return this.approvedBy;
  }

  getApprovedAt(): Date | null {
    return this.approvedAt;
  }

  addTask(task: ChargingTask): void {
    this.tasks.push(task);
  }

  findTask(taskId: string): ChargingTask | null {
    return this.tasks.find((t) => t.getTaskId() === taskId) ?? null;
  }

  updateTask(taskId: string, newSlot: TimeSlot, newPoint: ChargingPoint, newPriority: PriorityLevel): boolean {
    const task = this.findTask(taskId);
    if (!task) return false;
    task.adjust(newSlot, newPoint, newPriority);
    return true;
  }

  /** Kiểm tra một lượt sạc có trùng cổng sạc và khung giờ với lượt khác hay không. */
  hasPointConflict(targetTask: ChargingTask): boolean {
    return this.findConflictingTask(targetTask) !== null;
  }

  findConflictingTask(targetTask: ChargingTask): ChargingTask | null {
    return (
      this.tasks.find(
        (t) =>
          t !== targetTask &&
          t.getAssignedPoint() === targetTask.getAssignedPoint() &&
          t.getTimeSlot().overlapsWith(targetTask.getTimeSlot()),
      ) ?? null
    );
  }

  markAdjusted(): void {
    this.status = ScheduleStatus.ADJUSTED;
  }

  approve(operator: Operator, approvedAt: Date): void {
    this.status = ScheduleStatus.APPROVED;
    this.approvedBy = operator;
    this.approvedAt = approvedAt;
    this.tasks.forEach((t) => t.markApproved());
  }

  countByStatus(status: ChargingTaskStatus): number {
    return this.tasks.filter((t) => t.getStatus() === status).length;
  }

  /** Bản sao nông của lịch với bản sao từng lượt sạc. */
  cloneForAdjustment(): ChargingSchedule {
    const copy = new ChargingSchedule(this.scheduleId, this.shiftDate, this.shiftWindow, this.generatedAt);
    copy.status = this.status;
    copy.tasks = this.tasks.map((t) => t.clone());
    return copy;
  }
}
