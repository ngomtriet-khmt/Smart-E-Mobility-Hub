import type { Hub } from '../../domain/entities';

/** «dataType» Gợi ý Hub kèm khoảng cách – UC01, UC04–UC06, UC08, AUTO-04. */
export class HubRecommendation {
  constructor(
    private readonly hub: Hub,
    private readonly distanceMeters: number,
    private readonly availableResourceCount: number,
    private readonly reason: string,
    /** true nếu Hub nằm ngoài bán kính tìm kiếm và được gợi ý bởi AUTO-04. */
    private readonly isAlternative: boolean = false,
  ) {}

  getHub(): Hub {
    return this.hub;
  }

  getDistanceMeters(): number {
    return this.distanceMeters;
  }

  getAvailableResourceCount(): number {
    return this.availableResourceCount;
  }

  getReason(): string {
    return this.reason;
  }

  isAlternativeSuggestion(): boolean {
    return this.isAlternative;
  }
}
