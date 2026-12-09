import type { Reservation } from '../../domain/entities';
import { AllocationStatus } from '../../domain/enums';
import type { HubRecommendation } from './hub-recommendation';

/** «dataType» Kết quả giữ tài nguyên – UC03–UC06. */
export class AllocationResult {
  constructor(
    private readonly status: AllocationStatus,
    private readonly reservation: Reservation | null,
    private readonly alternativeHubs: HubRecommendation[],
    private readonly message: string,
  ) {}

  static success(reservation: Reservation, message: string): AllocationResult {
    return new AllocationResult(AllocationStatus.SUCCESS, reservation, [], message);
  }

  static unavailable(message: string, alternatives: HubRecommendation[] = []): AllocationResult {
    return new AllocationResult(AllocationStatus.UNAVAILABLE, null, alternatives, message);
  }

  static unverified(message: string): AllocationResult {
    return new AllocationResult(AllocationStatus.UNVERIFIED, null, [], message);
  }

  getStatus(): AllocationStatus {
    return this.status;
  }

  getReservation(): Reservation | null {
    return this.reservation;
  }

  getAlternativeHubs(): HubRecommendation[] {
    return [...this.alternativeHubs];
  }

  getMessage(): string {
    return this.message;
  }
}
