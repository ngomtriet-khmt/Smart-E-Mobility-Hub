import type { Hub, SharedVehicle } from '../../domain/entities';
import { SystemConfig } from '../../domain/valueobjects';

/** «dataType» Phương án điều chuyển do hệ thống đề xuất – UC15. */
export class TransferProposal {
  private projectedSourceOccupancyRate = 0;
  private projectedTargetOccupancyRate = 0;
  private projectedSourceAvailable = 0;
  private projectedTargetAvailable = 0;

  constructor(
    private readonly sourceHub: Hub,
    private readonly targetHub: Hub,
    private readonly recommendedCount: number,
    private readonly candidateVehicles: SharedVehicle[],
  ) {
    this.recalculateProjection(recommendedCount);
  }

  getSourceHub(): Hub {
    return this.sourceHub;
  }

  getTargetHub(): Hub {
    return this.targetHub;
  }

  getRecommendedCount(): number {
    return this.recommendedCount;
  }

  getCandidateVehicles(): SharedVehicle[] {
    return [...this.candidateVehicles];
  }

  getProjectedSourceOccupancyRate(): number {
    return this.projectedSourceOccupancyRate;
  }

  getProjectedTargetOccupancyRate(): number {
    return this.projectedTargetOccupancyRate;
  }

  getProjectedSourceAvailable(): number {
    return this.projectedSourceAvailable;
  }

  getProjectedTargetAvailable(): number {
    return this.projectedTargetAvailable;
  }

  /** Dự báo mức sử dụng của hai Hub nếu chuyển selectedCount xe (UC15 Alt 3, bước 5b). */
  recalculateProjection(selectedCount: number): void {
    const min = SystemConfig.MIN_RENTAL_BATTERY_PCT;
    const src = this.sourceHub;
    const tgt = this.targetHub;
    const srcUsed = src.getTotalParkingCapacity() - src.getFreeParkingSlotCount();
    const tgtUsed = tgt.getTotalParkingCapacity() - tgt.getFreeParkingSlotCount();
    this.projectedSourceOccupancyRate = Math.max(0, srcUsed - selectedCount) / src.getTotalParkingCapacity();
    this.projectedTargetOccupancyRate = Math.min(tgt.getTotalParkingCapacity(), tgtUsed + selectedCount) / tgt.getTotalParkingCapacity();
    this.projectedSourceAvailable = Math.max(0, src.getAvailableVehicleCount(min) - selectedCount);
    this.projectedTargetAvailable = tgt.getAvailableVehicleCount(min) + selectedCount;
  }
}
