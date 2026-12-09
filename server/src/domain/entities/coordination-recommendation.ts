import { PriorityLevel, RecommendationType } from '../enums';

/** Phương án điều phối đề xuất – UC20, UC21. */
export class CoordinationRecommendation {
  private selected = false;

  constructor(
    private readonly recommendationId: string,
    private readonly type: RecommendationType,
    private readonly sourceHubId: string | null,
    private readonly targetHubId: string | null,
    private readonly vehicleCount: number,
    private readonly estimatedTimeMinutes: number,
    private readonly priority: PriorityLevel,
    private readonly description: string,
    private readonly effectiveness: string = 'MEDIUM',
  ) {}

  getRecommendationId(): string {
    return this.recommendationId;
  }

  getType(): RecommendationType {
    return this.type;
  }

  getSourceHubId(): string | null {
    return this.sourceHubId;
  }

  getTargetHubId(): string | null {
    return this.targetHubId;
  }

  getVehicleCount(): number {
    return this.vehicleCount;
  }

  getEstimatedTimeMinutes(): number {
    return this.estimatedTimeMinutes;
  }

  getPriority(): PriorityLevel {
    return this.priority;
  }

  getDescription(): string {
    return this.description;
  }

  getEffectiveness(): string {
    return this.effectiveness;
  }

  isSelected(): boolean {
    return this.selected;
  }

  setSelected(selected: boolean): void {
    this.selected = selected;
  }
}
