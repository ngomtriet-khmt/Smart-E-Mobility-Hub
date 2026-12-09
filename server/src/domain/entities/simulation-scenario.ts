import { ScenarioType } from '../enums';
import { TimeSlot, ValidationResult } from '../valueobjects';

/** Cấu hình kịch bản mô phỏng – UC18. */
export class SimulationScenario {
  constructor(
    private readonly scenarioType: ScenarioType,
    private readonly affectedHubIds: string[],
    private readonly timeWindow: TimeSlot,
    private readonly demandIncreasePct: number,
    private readonly vehicleReductionPct: number,
    private readonly failedChargerCount: number,
  ) {}

  getScenarioType(): ScenarioType {
    return this.scenarioType;
  }

  getAffectedHubIds(): string[] {
    return [...this.affectedHubIds];
  }

  getTimeWindow(): TimeSlot {
    return this.timeWindow;
  }

  getDemandIncreasePct(): number {
    return this.demandIncreasePct;
  }

  getVehicleReductionPct(): number {
    return this.vehicleReductionPct;
  }

  getFailedChargerCount(): number {
    return this.failedChargerCount;
  }

  /** UC17 Exception 2: kiểm tra biên tham số. */
  validateParameters(maxSurgePct: number): ValidationResult {
    const result = ValidationResult.ok();
    if (this.affectedHubIds.length === 0) result.addError('Cần chọn ít nhất một Hub bị ảnh hưởng.', 'affectedHubIds');
    if (!Number.isInteger(this.demandIncreasePct) || this.demandIncreasePct < 0 || this.demandIncreasePct > maxSurgePct) {
      result.addError(`Mức tăng lượng khách phải trong khoảng 0–${maxSurgePct}%.`, 'demandIncreasePct');
    }
    if (!Number.isInteger(this.vehicleReductionPct) || this.vehicleReductionPct < 0 || this.vehicleReductionPct > 100) {
      result.addError('Mức giảm số xe phải trong khoảng 0–100%.', 'vehicleReductionPct');
    }
    if (!Number.isInteger(this.failedChargerCount) || this.failedChargerCount < 0) {
      result.addError('Số cổng sạc hỏng phải là số nguyên không âm.', 'failedChargerCount');
    }
    if (this.timeWindow.durationMinutes() > 12 * 60) {
      result.addError('Khung thời gian mô phỏng tối đa 12 giờ.', 'timeWindow');
    }
    return result;
  }
}
