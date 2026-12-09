import { GeoPoint } from './geo-point';

/** Bản ghi dữ liệu thiết bị – AUTO-01, UC08, UC12. */
export class TelemetryRecord {
  constructor(
    private readonly deviceId: string,
    private readonly vehicleId: string | null,
    private readonly hubId: string,
    private readonly location: GeoPoint,
    private readonly batteryLevel: number,
    private readonly reportedStatus: string,
    private readonly timestamp: Date,
  ) {}

  getDeviceId(): string {
    return this.deviceId;
  }

  getVehicleId(): string | null {
    return this.vehicleId;
  }

  getHubId(): string {
    return this.hubId;
  }

  getLocation(): GeoPoint {
    return this.location;
  }

  getBatteryLevel(): number {
    return this.batteryLevel;
  }

  getReportedStatus(): string {
    return this.reportedStatus;
  }

  getTimestamp(): Date {
    return this.timestamp;
  }

  isStale(currentTime: Date, maxAgeSeconds: number): boolean {
    return currentTime.getTime() - this.timestamp.getTime() > maxAgeSeconds * 1000;
  }
}
