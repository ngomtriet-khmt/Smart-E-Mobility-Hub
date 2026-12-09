/** Tóm tắt chuyến đi – UC08. */
export class TripSummary {
  constructor(
    private readonly rentalId: string,
    private readonly vehicleId: string,
    private readonly pickupHubName: string,
    private readonly returnHubName: string,
    private readonly durationMinutes: number,
    private readonly distanceKm: number,
    private readonly remainingBatteryPct: number,
  ) {}

  getRentalId(): string {
    return this.rentalId;
  }

  getVehicleId(): string {
    return this.vehicleId;
  }

  getPickupHubName(): string {
    return this.pickupHubName;
  }

  getReturnHubName(): string {
    return this.returnHubName;
  }

  getDurationMinutes(): number {
    return this.durationMinutes;
  }

  getDistanceKm(): number {
    return this.distanceKm;
  }

  getRemainingBatteryPct(): number {
    return this.remainingBatteryPct;
  }

  formatSummaryText(): string {
    return `Chuyến ${this.rentalId}: ${this.vehicleId}, ${this.pickupHubName} → ${this.returnHubName}, ${this.durationMinutes} phút, ${this.distanceKm.toFixed(1)} km, pin còn ${Math.round(this.remainingBatteryPct)}%.`;
  }
}
