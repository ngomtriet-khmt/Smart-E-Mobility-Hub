import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { MonitoringController } from '../../controller/monitoring.controller';
import { SharedVehicleStatus, UserRole } from '../../domain/enums';
import { SystemConfig } from '../../domain/valueobjects';
import { NotificationService } from '../../service/notification.service';
import { VehicleService } from '../../service/vehicle.service';
import { alertView, hubView, incidentView } from '../dto/views';
import { Roles } from '../security/decorators';

/** Router của MonitoringController – UC11, UC12, UC13. */
@Roles(UserRole.OPERATOR)
@Controller('monitoring')
export class MonitoringRoutes {
  constructor(
    private readonly monitoring: MonitoringController,
    private readonly vehicleService: VehicleService,
    private readonly notificationService: NotificationService,
  ) {}

  @Get('overview')
  overview() {
    this.monitoring.openMonitoring();
    const hubs = this.monitoring.getNetworkSummary();
    const fleet = this.vehicleService.getAllSharedVehicles();
    const count = (s: SharedVehicleStatus) => fleet.filter((v) => v.getStatus() === s).length;
    const views = hubs.map(hubView);
    return {
      iotConnected: this.monitoring.isIoTConnected(),
      lastSyncAt: this.monitoring.getLastSyncAt(),
      thresholds: {
        parkingOverload: SystemConfig.PARKING_OVERLOAD_THRESHOLD * 100,
        vehicleShortage: SystemConfig.VEHICLE_SHORTAGE_THRESHOLD * 100,
        minBattery: SystemConfig.MIN_RENTAL_BATTERY_PCT,
        staleSeconds: SystemConfig.STALE_TELEMETRY_SECONDS,
      },
      totals: {
        hubs: hubs.length,
        onlineHubs: hubs.filter((h) => h.isOnline()).length,
        fleet: fleet.length,
        available: views.reduce((s, h) => s + h.availableVehicles, 0),
        inUse: count(SharedVehicleStatus.IN_USE),
        charging: count(SharedVehicleStatus.CHARGING),
        needsCharging: count(SharedVehicleStatus.NEEDS_CHARGING),
        needsInspection: count(SharedVehicleStatus.NEEDS_INSPECTION),
        pendingTransfer: count(SharedVehicleStatus.PENDING_TRANSFER),
        reserved: count(SharedVehicleStatus.RESERVED),
        parkingCapacity: views.reduce((s, h) => s + h.totalCapacity, 0),
        freeParking: views.reduce((s, h) => s + h.freeParkingSlots, 0),
        chargers: views.reduce((s, h) => s + h.totalChargingPoints, 0),
        freeChargers: views.reduce((s, h) => s + h.freeChargingPoints, 0),
        faultyChargers: views.reduce((s, h) => s + h.faultyChargingPoints, 0),
        chargingInUse: views.reduce((s, h) => s + h.chargingInUse, 0),
      },
      hubs: views,
      alerts: this.monitoring.getActiveAlerts().map(alertView),
      incidents: this.monitoring.getOpenIncidents().map((i) => incidentView(i)),
    };
  }

  @Post('refresh')
  @HttpCode(200)
  refresh() {
    return { iotConnected: this.monitoring.refreshNetworkState(), lastSyncAt: this.monitoring.getLastSyncAt() };
  }

  @Get('usage-24h')
  usage() {
    return this.monitoring.get24HourUsage().map((s) => ({
      at: s.at,
      vehiclesInUseRate: Math.round(s.vehiclesInUseRate * 1000) / 10,
      parkingUsedRate: Math.round(s.parkingUsedRate * 1000) / 10,
      vehiclesInUse: s.vehiclesInUse,
      parkingUsed: s.parkingUsed,
    }));
  }

  @Post('alerts/:alertId/ack')
  @HttpCode(200)
  ack(@Param('alertId') alertId: string) {
    this.monitoring.acknowledgeAlert(alertId);
    return this.monitoring.getActiveAlerts().map(alertView);
  }

  @Get('notifications')
  notifications() {
    return this.notificationService.getSentNotifications().slice(0, 30);
  }
}
