import { Inject, Injectable, Logger } from '@nestjs/common';
import { Clock } from '../common/util/clock';
import { Hub } from '../domain/entities';
import { IncidentFaultType, ResourceType, SharedVehicleStatus } from '../domain/enums';
import { SystemConfig } from '../domain/valueobjects';
import { HubService } from './hub.service';
import { IncidentService } from './incident.service';
import type { IHubStateObserver, IIoTGateway } from './interfaces';
import { IOT_GATEWAY } from './tokens';
import { VehicleService } from './vehicle.service';

/** Đồng bộ gần thời gian thực và báo cho observer – AUTO-01, UC12 (mẫu Observer, AD-6). */
@Injectable()
export class TelemetryService {
  private readonly logger = new Logger('TelemetryService');
  private observers: IHubStateObserver[] = [];
  private lastSyncAt: Date | null = null;
  private connected = true;

  constructor(
    @Inject(IOT_GATEWAY) private readonly iotGateway: IIoTGateway,
    private readonly hubService: HubService,
    private readonly vehicleService: VehicleService,
    private readonly incidentService: IncidentService,
  ) {}

  registerObserver(observer: IHubStateObserver): void {
    if (!this.observers.includes(observer)) this.observers.push(observer);
  }

  removeObserver(observer: IHubStateObserver): void {
    this.observers = this.observers.filter((o) => o !== observer);
  }

  /**
   * Nhận dữ liệu từ IIoTGateway, cập nhật vị trí, mức pin của xe và trạng thái kết nối của Hub,
   * rồi báo cho các observer. Trả về false nếu mất kết nối với hệ thống IoT (UC11 Exception 1).
   */
  syncNetworkTelemetry(): boolean {
    const now = Clock.now();
    let records;
    try {
      records = this.iotGateway.fetchAllTelemetry();
    } catch (err) {
      if (this.connected) this.logger.warn(`Mất kết nối dữ liệu IoT: ${(err as Error).message}`);
      this.connected = false;
      return false;
    }
    this.connected = true;

    const heartbeatHubs = new Set<string>();
    for (const r of records) {
      const vehicleId = r.getVehicleId();
      if (!vehicleId) {
        heartbeatHubs.add(r.getHubId());
        continue;
      }
      const vehicle = this.vehicleService.findById(vehicleId);
      if (!vehicle) continue;
      vehicle.applyTelemetry(r.getLocation(), r.getBatteryLevel(), r.getTimestamp());
      // Xe sạc đầy: giải phóng cổng sạc và đưa xe về Sẵn sàng.
      if (vehicle.getStatus() === SharedVehicleStatus.CHARGING && vehicle.getBatteryLevel() >= 100) {
        const hub = vehicle.getCurrentHub();
        hub?.getChargingPoints().find((p) => p.getCurrentVehicleId() === vehicleId)?.finishCharging();
        if (hub) vehicle.releaseToHub(hub, SystemConfig.MIN_RENTAL_BATTERY_PCT);
      }
    }

    for (const hub of this.hubService.getAllHubs()) {
      const online = heartbeatHubs.has(hub.getHubId());
      const wasOnline = hub.isOnline();
      hub.markConnectionStatus(online, now);
      if (wasOnline && !online) {
        this.incidentService.recordAutomaticIncident(
          hub,
          `GW-${hub.getHubId()}`,
          ResourceType.PARKING_SLOT,
          IncidentFaultType.IOT_CONNECTION_LOSS,
          `Bộ thu phát IoT GW-${hub.getHubId()} tại ${hub.getName()} không phản hồi.`,
        );
      }
      this.notifyObservers(hub);
    }
    this.lastSyncAt = now;
    return true;
  }

  getLastSyncAt(): Date | null {
    return this.lastSyncAt;
  }

  isConnected(): boolean {
    return this.connected;
  }

  private notifyObservers(hub: Hub): void {
    for (const o of this.observers) o.onHubStateUpdated(hub);
  }
}
