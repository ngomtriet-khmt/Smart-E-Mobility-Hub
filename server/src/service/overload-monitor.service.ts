import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../common/util/clock';
import { codeId } from '../common/util/id.util';
import { Alert, Hub } from '../domain/entities';
import { AlertStatus, AlertType } from '../domain/enums';
import { SystemConfig } from '../domain/valueobjects';
import type { IHubStateObserver } from './interfaces';
import type { IPushChannel, IRepository } from './port';
import { ALERT_REPOSITORY, PUSH_CHANNEL } from './tokens';

/** Hiện thực IHubStateObserver – phát hiện Hub quá tải (UC11, UC13, UC15, AUTO-03). */
@Injectable()
export class OverloadMonitorService implements IHubStateObserver {
  constructor(
    @Inject(ALERT_REPOSITORY) private readonly alerts: IRepository<Alert>,
    @Inject(PUSH_CHANNEL) private readonly push: IPushChannel,
  ) {}

  onHubStateUpdated(hub: Hub): void {
    const created = this.evaluateHub(hub);
    const closed = this.closeAlertIfNormalized(hub);
    if (created || closed) this.push.publish('alerts:update', { hubId: hub.getHubId(), at: Clock.now() }, 'operators');
  }

  /** So sánh mức sử dụng của Hub với ngưỡng AUTO-03, tạo cảnh báo mới nếu vượt. */
  evaluateHub(hub: Hub): Alert | null {
    hub.evaluateLoadStatus(SystemConfig.PARKING_OVERLOAD_THRESHOLD, SystemConfig.VEHICLE_SHORTAGE_THRESHOLD);
    const now = Clock.now();
    const min = SystemConfig.MIN_RENTAL_BATTERY_PCT;
    const occupancy = hub.getParkingOccupancyRate();
    const used = hub.getTotalParkingCapacity() - hub.getFreeParkingSlotCount();
    const available = hub.getAvailableVehicleCount(min);
    const availabilityRate = hub.getVehicleAvailabilityRate(min);
    let created: Alert | null = null;

    const parkingMsg = `${used}/${hub.getTotalParkingCapacity()} chỗ đã dùng (${(occupancy * 100).toFixed(1)}%) · Ngưỡng ≥${SystemConfig.PARKING_OVERLOAD_THRESHOLD * 100}%`;
    const shortageMsg = `${available} xe / sức chứa ${hub.getTotalParkingCapacity()} chỗ (${Math.round(availabilityRate * 100)}%) · Ngưỡng ≤${SystemConfig.VEHICLE_SHORTAGE_THRESHOLD * 100}%`;

    if (occupancy >= SystemConfig.PARKING_OVERLOAD_THRESHOLD) created = this.upsert(hub, AlertType.PARKING_NEAR_FULL, parkingMsg, now) ?? created;
    if (availabilityRate <= SystemConfig.VEHICLE_SHORTAGE_THRESHOLD) created = this.upsert(hub, AlertType.VEHICLE_SHORTAGE, shortageMsg, now) ?? created;
    if (!hub.isOnline()) {
      created = this.upsert(hub, AlertType.IOT_DISCONNECTED, `Không nhận được tín hiệu từ bộ thu phát GW-${hub.getHubId()}.`, now) ?? created;
    }
    return created;
  }

  getActiveAlerts(): Alert[] {
    return this.alerts
      .findAll()
      .filter((a) => !a.isClosed())
      .sort((a, b) => b.getCreatedAt().getTime() - a.getCreatedAt().getTime());
  }

  getClosedAlerts(): Alert[] {
    return this.alerts.findAll().filter((a) => a.isClosed());
  }

  getAlertById(alertId: string): Alert | null {
    return this.alerts.findById(alertId);
  }

  acknowledgeAlert(alertId: string): void {
    this.alerts.findById(alertId)?.acknowledge();
    this.push.publish('alerts:update', { alertId, at: Clock.now() }, 'operators');
  }

  /** Đóng các cảnh báo của Hub khi chỉ số đã trở lại dưới ngưỡng (UC15 Alt 5, bước 10c). */
  closeAlertIfNormalized(hub: Hub): boolean {
    const min = SystemConfig.MIN_RENTAL_BATTERY_PCT;
    let closedAny = false;
    for (const alert of this.getActiveAlerts().filter((a) => a.getHub() === hub)) {
      const normal =
        (alert.getType() === AlertType.PARKING_NEAR_FULL && hub.getParkingOccupancyRate() < SystemConfig.PARKING_OVERLOAD_THRESHOLD) ||
        (alert.getType() === AlertType.VEHICLE_SHORTAGE && hub.getVehicleAvailabilityRate(min) > SystemConfig.VEHICLE_SHORTAGE_THRESHOLD) ||
        (alert.getType() === AlertType.IOT_DISCONNECTED && hub.isOnline());
      if (normal) {
        alert.close(Clock.now());
        closedAny = true;
      }
    }
    return closedAny;
  }

  private upsert(hub: Hub, type: AlertType, message: string, now: Date): Alert | null {
    const existing = this.getActiveAlerts().find((a) => a.getHub() === hub && a.getType() === type);
    if (existing) {
      existing.updateMessage(message);
      return null;
    }
    const alert = new Alert(codeId('CB', 4), hub, type, message, now);
    this.alerts.save(alert);
    return alert;
  }

  /** Cảnh báo đang mở hoặc đã xác nhận, chưa được điều phối (dùng cho UC15). */
  getDispatchableAlerts(): Alert[] {
    return this.getActiveAlerts().filter(
      (a) => (a.getType() === AlertType.PARKING_NEAR_FULL || a.getType() === AlertType.VEHICLE_SHORTAGE) && a.getStatus() !== AlertStatus.IN_PROGRESS,
    );
  }
}
