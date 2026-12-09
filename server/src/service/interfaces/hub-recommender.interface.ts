import type { Hub } from '../../domain/entities';
import type { SearchCriteria } from '../../domain/valueobjects';
import type { HubRecommendation } from '../dto/hub-recommendation';

/** Mẫu Strategy cho gợi ý Hub thay thế (AUTO-04, AD-10). */
export interface IHubRecommender {
  recommendAlternatives(originHub: Hub | null, criteria: SearchCriteria, allHubs: Hub[]): HubRecommendation[];
}
