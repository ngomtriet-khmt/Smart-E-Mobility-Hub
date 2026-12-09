import { Injectable } from '@nestjs/common';
import { ChargingSchedule, Operator } from '../domain/entities';
import { ValidationResult } from '../domain/valueobjects';
import { ChargingService, ScheduleAdjustment } from '../service/charging.service';

export type VerifyOutcome = 'OK' | 'RESOURCE_CHANGED' | 'MISSING_DATA' | 'NO_SCHEDULE';

/** UC16: lập lịch sạc thông minh. */
@Injectable()
export class ChargingScheduleController {
  constructor(private readonly chargingService: ChargingService) {}

  /** UC16 bước 1–3: lấy lịch đề xuất (AUTO-02). Alt 1: trả null khi không có nhu cầu sạc. */
  loadProposedSchedule(regenerate = false): ChargingSchedule | null {
    if (regenerate) return this.chargingService.generateProposedSchedule();
    // UC16 Alt 1: ca kế tiếp đã có lịch được duyệt thì không tự sinh đề xuất mới khi mở màn hình.
    if (!this.chargingService.getProposedSchedule() && !this.chargingService.getCurrentActiveSchedule()) return this.chargingService.generateProposedSchedule();
    return this.chargingService.getProposedSchedule();
  }

  /** UC16 Alt 2 (5b–5e, 5d1): điều chỉnh một hoặc nhiều lượt sạc. */
  adjustScheduleTasks(adjustments: ScheduleAdjustment[]): { result: ValidationResult; schedule: ChargingSchedule } {
    return this.chargingService.applyAdjustments(adjustments);
  }

  /** UC16 bước 6–7: kiểm tra lại trạng thái tài nguyên. Exception 1 → tạo lại lịch đề xuất (6e). */
  verifyAndRequestApproval(): { outcome: VerifyOutcome; result: ValidationResult; schedule: ChargingSchedule | null } {
    const schedule = this.chargingService.getProposedSchedule();
    if (!schedule) {
      const r = ValidationResult.ok();
      r.addError('Không có lịch đề xuất.');
      return { outcome: 'NO_SCHEDULE', result: r, schedule: null };
    }
    const result = this.chargingService.verifyResourcesBeforeApproval(schedule);
    if (result.isValid()) return { outcome: 'OK', result, schedule };
    const missing = result.getErrors().some((e) => e.startsWith('MISSING_DATA'));
    if (missing) return { outcome: 'MISSING_DATA', result, schedule };
    const regenerated = this.chargingService.generateProposedSchedule();
    return { outcome: 'RESOURCE_CHANGED', result, schedule: regenerated };
  }

  /** UC16 bước 8–10. Exception 3: trả false khi không lưu được, lịch hiện hành giữ nguyên. */
  approveSchedule(operator: Operator): boolean {
    const schedule = this.chargingService.getProposedSchedule();
    if (!schedule) return false;
    return this.chargingService.approveAndSaveSchedule(schedule, operator);
  }

  getCurrentActiveSchedule(): ChargingSchedule | null {
    return this.chargingService.getCurrentActiveSchedule();
  }
}
