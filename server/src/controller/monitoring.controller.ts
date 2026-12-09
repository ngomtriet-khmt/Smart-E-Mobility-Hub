import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { Clock } from '../common/util/clock';
import { addMinutes } from '../common/util/time.util';
import { Alert, Hub, IncidentReport } from '../domain/entities';
import { SharedVehicleStatus } from '../domain/enums';
import { HubService } from '../service/hub.service';
import { IncidentService } from '../service/incident.service';
import type { IHubStateObserver } from '../service/interfaces';
import { OverloadMonitorService } from '../service/overload-monitor.service';
import type { IPushChannel } from '../service/port';
import { TelemetryService } from '../service/telemetry.service';
import { PUSH_CHANNEL } from '../service/tokens';
import { VehicleService } from '../service/vehicle.service';

export interface UsageSample {
  at: Date;
  vehiclesInUseRate: number;
  parkingUsedRate: number;
  vehiclesInUse: number;
  parkingUsed: number;
}

/** Hiện thực IHubStateObserver – giám sát mạng lưới (UC11, UC12, UC13). */
@Injectable()
export class MonitoringController implements IHubStateObserver, OnModuleInit {
  private isMonitoringActive = false;
  private pendingHubIds = new Set<string>();
  private usageSamples: UsageSample[] = [];

  constructor(
    private readonly telemetryService: TelemetryService,
    private readonly overloadMonitorService: OverloadMonitorService,
    private readonly hubService: HubService,
    private readonly incidentService: IncidentService,
    private readonly vehicleService: VehicleService,
    @Inject(PUSH_CHANNEL) private readonly push: IPushChannel,
  ) {}

  /** Đăng ký observer theo thứ tự: đánh giá quá tải trước, cập nhật dashboard sau (AD-6). */
  onModuleInit(): void {
    this.telemetryService.registerObserver(this.overloadMonitorService);
    this.telemetryService.registerObserver(this);
  }

  openMonitoring(): void {
    this.isMonitoringActive = true;
  }

  closeMonitoring(): void {
    this.isMonitoringActive = false;
  }

  isMonitoring(): boolean {
    return this.isMonitoringActive;
  }

  /** UC11 bước 3–7: đồng bộ dữ liệu IoT một lần ngay (thủ công). */
  refreshNetworkState(): boolean {
    const ok = this.telemetryService.syncNetworkTelemetry();
    this.flush();
    return ok;
  }

  onHubStateUpdated(hub: Hub): void {
    this.pendingHubIds.add(hub.getHubId());
  }

  /** Đẩy trạng thái mới tới dashboard qua WebSocket (gọi sau mỗi lần đồng bộ). */
  flush(): void {
    const hubIds = [...this.pendingHubIds];
    this.pendingHubIds.clear();
    this.push.publish(
      'network:update',
      { hubIds, iotConnected: this.isIoTConnected(), lastSyncAt: this.telemetryService.getLastSyncAt() },
      'all',
    );
  }

  getNetworkSummary(): Hub[] {
    return this.hubService.getAllHubs();
  }

  getActiveAlerts(): Alert[] {
    return this.overloadMonitorService.getActiveAlerts();
  }

  getOpenIncidents(): IncidentReport[] {
    return this.incidentService.getOpenIncidents();
  }

  acknowledgeAlert(alertId: string): void {
    this.overloadMonitorService.acknowledgeAlert(alertId);
  }

  isIoTConnected(): boolean {
    return this.telemetryService.isConnected();
  }

  getLastSyncAt(): Date | null {
    return this.telemetryService.getLastSyncAt();
  }

  // ---------------- biểu đồ 24 giờ (display24HourUsageChart) ----------------
  recordUsageSample(): void {
    const sample = this.currentUsage(Clock.now());
    this.usageSamples.push(sample);
    const cutoff = addMinutes(Clock.now(), -24 * 60).getTime();
    this.usageSamples = this.usageSamples.filter((s) => s.at.getTime() >= cutoff);
  }

  /** Dữ liệu 24 giờ: phần lịch sử trước khi server chạy được dựng từ mẫu mô phỏng theo giờ trong ngày. */
  get24HourUsage(): UsageSample[] {
    if (this.usageSamples.length === 0) this.backfillHistory();
    return this.usageSamples;
  }

  private currentUsage(at: Date): UsageSample {
    const hubs = this.hubService.getAllHubs();
    const capacity = hubs.reduce((s, h) => s + h.getTotalParkingCapacity(), 0);
    const parkingUsed = hubs.reduce((s, h) => s + (h.getTotalParkingCapacity() - h.getFreeParkingSlotCount()), 0);
    const fleet = this.vehicleService.getAllSharedVehicles();
    const inUse = fleet.filter((v) => v.getStatus() === SharedVehicleStatus.IN_USE).length;
    return { at, vehiclesInUse: inUse, parkingUsed, vehiclesInUseRate: inUse / fleet.length, parkingUsedRate: parkingUsed / capacity };
  }

  private backfillHistory(): void {
    const now = this.currentUsage(Clock.now());
    const samples: UsageSample[] = [];
    for (let i = 24 * 2; i >= 1; i--) {
      const at = addMinutes(Clock.now(), -i * 30);
      const hour = at.getHours() + at.getMinutes() / 60;
      // Nhu cầu cao vào 7–9h và 16–18h, thấp về đêm.
      const demand = Math.max(0.03, 0.12 + 0.18 * Math.exp(-((hour - 8) ** 2) / 3) + 0.2 * Math.exp(-((hour - 17) ** 2) / 4));
      const parking = Math.min(0.92, 0.55 + 0.25 * Math.exp(-((hour - 2) ** 2) / 18) - 0.1 * Math.exp(-((hour - 17) ** 2) / 4));
      const fleet = this.vehicleService.getAllSharedVehicles().length;
      samples.push({ at, vehiclesInUseRate: demand, parkingUsedRate: parking, vehiclesInUse: Math.round(demand * fleet), parkingUsed: Math.round(parking * 560) });
    }
    samples.push(now);
    this.usageSamples = samples;
  }

  resetHistory(): void {
    this.usageSamples = [];
  }
}
