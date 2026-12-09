import type { CoordinationRecommendation } from './coordination-recommendation';

/** Kết quả đánh giá ảnh hưởng – UC19, UC20. */
export class SimulationResult {
  /** Composition: SimulationResult ◆— CoordinationRecommendation. */
  private recommendations: CoordinationRecommendation[] = [];

  constructor(
    private readonly affectedHubCount: number,
    private readonly additionalDemandCount: number,
    private readonly vehicleShortageCount: number,
    private readonly congestionProbabilityPct: number,
    private readonly headline: string = '',
  ) {
    if (congestionProbabilityPct < 0 || congestionProbabilityPct > 100) {
      throw new Error('congestionProbabilityPct phải trong khoảng 0–100');
    }
  }

  getAffectedHubCount(): number {
    return this.affectedHubCount;
  }

  getAdditionalDemandCount(): number {
    return this.additionalDemandCount;
  }

  getVehicleShortageCount(): number {
    return this.vehicleShortageCount;
  }

  getCongestionProbabilityPct(): number {
    return this.congestionProbabilityPct;
  }

  getHeadline(): string {
    return this.headline;
  }

  getRecommendations(): CoordinationRecommendation[] {
    return [...this.recommendations];
  }

  addRecommendation(recommendation: CoordinationRecommendation): void {
    this.recommendations.push(recommendation);
  }

  getSelectedRecommendations(): CoordinationRecommendation[] {
    return this.recommendations.filter((r) => r.isSelected());
  }
}
