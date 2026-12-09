/**
 * Singleton gom các quy tắc nghiệp vụ dùng chung (Sub 3, Phụ lục A.2).
 * Lớp khác tham chiếu SystemConfig.getInstance(), không khai báo lại ngưỡng.
 */
export class SystemConfig {
  private static instance: SystemConfig | null = null;

  static readonly HOLD_DURATION_MINUTES: number = 15;
  static readonly MIN_RENTAL_BATTERY_PCT: number = 20.0;
  static readonly PARKING_OVERLOAD_THRESHOLD: number = 0.9;
  static readonly VEHICLE_SHORTAGE_THRESHOLD: number = 0.1;
  static readonly DEFAULT_SEARCH_RADIUS_METERS: number = 1000.0;
  static readonly MAX_IOT_RETRIES: number = 1;
  static readonly STALE_TELEMETRY_SECONDS: number = 120;

  private maxScenarioSurgePct = 500;

  private constructor() {}

  static getInstance(): SystemConfig {
    if (!SystemConfig.instance) SystemConfig.instance = new SystemConfig();
    return SystemConfig.instance;
  }

  getMaxScenarioSurgePct(): number {
    return this.maxScenarioSurgePct;
  }

  setMaxScenarioSurgePct(pct: number): void {
    if (pct <= 0) throw new Error('maxScenarioSurgePct phải lớn hơn 0');
    this.maxScenarioSurgePct = pct;
  }
}
