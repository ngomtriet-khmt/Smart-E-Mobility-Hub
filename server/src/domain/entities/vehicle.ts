import { VehicleType } from '../enums';

/** Phương tiện điện nói chung – UC01–UC08, UC14–UC16. */
export abstract class Vehicle {
  private batteryLevel: number;

  constructor(
    private readonly vehicleId: string,
    private readonly vehicleType: VehicleType,
    private readonly plateNumber: string,
    batteryLevel: number,
    private readonly maxRangeKm: number,
  ) {
    if (maxRangeKm <= 0) throw new Error('maxRangeKm phải > 0');
    this.batteryLevel = Vehicle.clampBattery(batteryLevel);
  }

  private static clampBattery(level: number): number {
    return Math.min(100, Math.max(0, level));
  }

  getVehicleId(): string {
    return this.vehicleId;
  }

  getVehicleType(): VehicleType {
    return this.vehicleType;
  }

  getPlateNumber(): string {
    return this.plateNumber;
  }

  getBatteryLevel(): number {
    return this.batteryLevel;
  }

  getMaxRangeKm(): number {
    return this.maxRangeKm;
  }

  updateBatteryLevel(level: number): void {
    this.batteryLevel = Vehicle.clampBattery(level);
  }

  getEstimatedRangeKm(): number {
    return Math.round((this.maxRangeKm * this.batteryLevel) / 100);
  }

  isLowBattery(thresholdPct: number): boolean {
    return this.batteryLevel < thresholdPct;
  }

  abstract isSharedFleet(): boolean;
}
