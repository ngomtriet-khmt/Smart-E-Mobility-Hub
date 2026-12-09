import { Inject, Injectable } from '@nestjs/common';
import { DomainError, NotFoundError, ValidationFailedError } from '../common/exception/domain.error';
import { Clock } from '../common/util/clock';
import { codeId } from '../common/util/id.util';
import { FieldStaff, Hub, IncidentReport, SharedVehicle } from '../domain/entities';
import { IncidentFaultType, IncidentStatus, PriorityLevel, ResourceType, SharedVehicleStatus } from '../domain/enums';
import { SystemConfig } from '../domain/valueobjects';
import { ChargingService } from './charging.service';
import { HubService } from './hub.service';
import type { IIoTGateway } from './interfaces';
import { NotificationService } from './notification.service';
import type { IPushChannel, IRepository } from './port';
import { INCIDENT_REPOSITORY, IOT_GATEWAY, PUSH_CHANNEL } from './tokens';
import { VehicleService } from './vehicle.service';

const DEFAULT_PRIORITY: Record<IncidentFaultType, PriorityLevel> = {
  [IncidentFaultType.CHARGER_FAILURE]: PriorityLevel.URGENT,
  [IncidentFaultType.LOCK_UNLOCK_FAILURE]: PriorityLevel.HIGH,
  [IncidentFaultType.VEHICLE_DAMAGE]: PriorityLevel.HIGH,
  [IncidentFaultType.IOT_CONNECTION_LOSS]: PriorityLevel.NORMAL,
};

export interface ProcessOutcome {
  isolated: boolean;
  /** Xe đang trong chuyến đi nên chưa cô lập được. */
  vehicleInUse: boolean;
  affectedScheduleTasks: boolean;
  alternativeHubIds: string[];
}

/** Ghi nhận và xử lý sự cố – UC07, UC08, UC11, UC14, UC15 + AUTO-07. */
@Injectable()
export class IncidentService {
  constructor(
    @Inject(INCIDENT_REPOSITORY) private readonly incidents: IRepository<IncidentReport>,
    @Inject(IOT_GATEWAY) private readonly iotGateway: IIoTGateway,
    private readonly hubService: HubService,
    private readonly vehicleService: VehicleService,
    private readonly chargingService: ChargingService,
    private readonly notificationService: NotificationService,
    @Inject(PUSH_CHANNEL) private readonly push: IPushChannel,
  ) {}

  /** AUTO-07: tạo báo cáo sự cố tự động (mở/khóa thất bại, thiết bị IoT không phản hồi). */
  recordAutomaticIncident(
    hub: Hub | null,
    resourceId: string,
    resourceType: ResourceType,
    faultType: IncidentFaultType,
    description: string,
    reportedBy = 'AUTO-07',
  ): IncidentReport {
    const duplicate = this.incidents
      .findAll()
      .find((i) => i.getStatus() !== IncidentStatus.RESOLVED && i.getResourceId() === resourceId && i.getFaultType() === faultType);
    if (duplicate) return duplicate;
    const incident = new IncidentReport(codeId('SC', 4), hub, resourceId, resourceType, faultType, description, reportedBy, Clock.now());
    incident.setInitialPriority(DEFAULT_PRIORITY[faultType]);
    this.incidents.save(incident);
    this.publish();
    return incident;
  }

  /** UC14 Alt 1: ghi nhận sự cố thủ công, kiểm tra dữ liệu hợp lệ (Exception 1). */
  createManualIncident(
    hubId: string,
    resourceId: string,
    resourceType: ResourceType,
    faultType: IncidentFaultType,
    description: string,
    reporter: string,
  ): IncidentReport {
    const errors: string[] = [];
    const fields: Record<string, string> = {};
    const hub = this.hubService.getHubById(hubId);
    if (!hub) {
      errors.push('Hub không tồn tại.');
      fields.hubId = 'Hub không tồn tại.';
    }
    const id = resourceId.trim().toUpperCase();
    if (hub && !this.resourceBelongsToHub(hub, id, resourceType)) {
      const msg = `Mã ${resourceId || '(trống)'} không thuộc ${hub.getName()} hoặc sai loại tài nguyên.`;
      errors.push(msg);
      fields.resourceId = msg;
    }
    if (!description || description.trim().length < 10) {
      errors.push('Mô tả sự cố cần ít nhất 10 ký tự.');
      fields.description = 'Mô tả sự cố cần ít nhất 10 ký tự.';
    }
    const typeMatches =
      (resourceType === ResourceType.CHARGING_POINT && faultType === IncidentFaultType.CHARGER_FAILURE) ||
      (resourceType === ResourceType.SHARED_VEHICLE && faultType !== IncidentFaultType.CHARGER_FAILURE) ||
      faultType === IncidentFaultType.IOT_CONNECTION_LOSS;
    if (!typeMatches) {
      errors.push('Loại lỗi không phù hợp với loại tài nguyên.');
      fields.faultType = 'Loại lỗi không phù hợp với loại tài nguyên.';
    }
    if (errors.length) throw new ValidationFailedError(errors, { fields });

    const canonicalId =
      resourceType === ResourceType.CHARGING_POINT ? hub!.findChargingPointById(id)?.getPointCode() ?? id : id;
    const incident = new IncidentReport(codeId('SC', 4), hub, canonicalId, resourceType, faultType, description.trim(), reporter, Clock.now());
    incident.setInitialPriority(DEFAULT_PRIORITY[faultType]);
    this.incidents.save(incident);
    this.publish();
    return incident;
  }

  getOpenIncidents(): IncidentReport[] {
    return this.incidents.findAll().filter((i) => i.getStatus() === IncidentStatus.OPEN);
  }

  getAllIncidents(): IncidentReport[] {
    return this.incidents.findAll().sort((a, b) => b.getCreatedAt().getTime() - a.getCreatedAt().getTime());
  }

  getIncidentById(incidentId: string): IncidentReport | null {
    return this.incidents.findById(incidentId);
  }

  /** Xe có sự cố đã được tiếp nhận xử lý (Đang xử lý) thì chuyển Cần kiểm tra khi trả về Hub. */
  hasPendingInspection(vehicleId: string): boolean {
    return this.incidents
      .findAll()
      .some(
        (i) =>
          i.getStatus() === IncidentStatus.IN_PROGRESS && i.getResourceId() === vehicleId,
      );
  }

  /** UC14 Alt 2: gửi yêu cầu kiểm tra kết nối lại một lần. */
  retryIoTConnection(incidentId: string): boolean {
    const incident = this.requireIncident(incidentId);
    const deviceId = incident.getResourceId();
    const ok = this.iotGateway.pingDevice(deviceId);
    incident.addLog(Clock.now(), ok ? 'Thiết bị phản hồi bình thường khi kiểm tra lại.' : 'Thiết bị vẫn không phản hồi khi kiểm tra lại.');
    if (ok) {
      incident.markResolved(Clock.now());
      incident.getHub()?.markConnectionStatus(true, Clock.now());
    }
    this.publish();
    return ok;
  }

  /** UC14 bước 5–7: phân loại, gán ưu tiên, cô lập tài nguyên lỗi và xuất yêu cầu sửa chữa. */
  processIncident(incidentId: string, faultType: IncidentFaultType, priority: PriorityLevel, staff: FieldStaff | null, plan = ''): ProcessOutcome {
    const incident = this.requireIncident(incidentId);
    if (!incident.isOpen()) {
      throw new DomainError('INCIDENT_ALREADY_HANDLED', `Sự cố ${incidentId} đã được xử lý trước đó.`, 409);
    }
    incident.classifyAndAssign(faultType, priority, staff, plan);
    const outcome: ProcessOutcome = { isolated: false, vehicleInUse: false, affectedScheduleTasks: false, alternativeHubIds: [] };
    const hub = incident.getHub();

    if (incident.getResourceType() === ResourceType.SHARED_VEHICLE) {
      const vehicle = this.vehicleService.findById(incident.getResourceId());
      if (vehicle?.getStatus() === SharedVehicleStatus.IN_USE) {
        // Không thể khóa xe khi sinh viên đang dùng: chỉ ghi nhận, xe được kiểm tra khi trả về Hub.
        outcome.vehicleInUse = true;
        incident.addLog(Clock.now(), `Xe ${incident.getResourceId()} đang trong chuyến đi, chưa cô lập. Xe sẽ chuyển sang Cần kiểm tra khi trả về Hub.`);
      } else if (vehicle && vehicle.getStatus() !== SharedVehicleStatus.NEEDS_INSPECTION) {
        vehicle.markNeedsInspection();
        outcome.isolated = true;
        incident.addLog(Clock.now(), `Cô lập xe ${incident.getResourceId()} (Cần kiểm tra).`);
      } else if (vehicle) {
        incident.addLog(Clock.now(), `Xe ${incident.getResourceId()} đã ở trạng thái Cần kiểm tra.`);
      }
    } else if (incident.getResourceType() === ResourceType.CHARGING_POINT && hub) {
      const point = hub.findChargingPointById(incident.getResourceId());
      if (point && point.isOperational()) {
        const chargingVehicleId = point.getCurrentVehicleId();
        point.markFaulty();
        outcome.isolated = true;
        if (chargingVehicleId) {
          const v = this.vehicleService.findById(chargingVehicleId);
          if (v && v.getStatus() === SharedVehicleStatus.CHARGING) v.markNeedsCharging();
        }
      }
      // Alt 3: lịch sạc và đăng ký bị ảnh hưởng
      if (point) {
        this.chargingService.flagScheduleAdjustmentNeeded(hub.getHubId(), point.getPointId());
        outcome.affectedScheduleTasks = true;
        outcome.alternativeHubIds = this.hubService.suggestAlternativesAround(hub, ResourceType.CHARGING_POINT).map((r) => r.getHub().getHubId());
      }
      incident.addLog(Clock.now(), `Chuyển cổng sạc ${incident.getResourceId()} sang Ngừng hoạt động.`);
    }

    if (faultType === IncidentFaultType.IOT_CONNECTION_LOSS) this.notificationService.notifyIoTVendor(incident);
    if (staff) this.notificationService.sendRepairAssignment(staff, incident);
    incident.addLog(Clock.now(), `Chuyển sang Đang xử lý, ưu tiên ${priority}${staff ? `, giao ${staff.getFullName()}` : ''}.`);
    this.publish();
    return outcome;
  }

  /** UC14 Alt 4: đóng sự cố đã sửa xong và khôi phục tài nguyên. */
  resolveIncident(incidentId: string): void {
    const incident = this.requireIncident(incidentId);
    if (incident.getStatus() === IncidentStatus.RESOLVED) {
      throw new DomainError('INCIDENT_ALREADY_HANDLED', `Sự cố ${incidentId} đã được đóng trước đó.`, 409);
    }
    const hub = incident.getHub();
    if (incident.getResourceType() === ResourceType.SHARED_VEHICLE) {
      const vehicle = this.vehicleService.findById(incident.getResourceId());
      if (vehicle && vehicle.getStatus() === SharedVehicleStatus.NEEDS_INSPECTION) {
        const at = vehicle.getCurrentHub() ?? hub;
        if (at) vehicle.releaseToHub(at, SystemConfig.MIN_RENTAL_BATTERY_PCT);
      }
    } else if (incident.getResourceType() === ResourceType.CHARGING_POINT && hub) {
      hub.findChargingPointById(incident.getResourceId())?.restoreToFree();
    }
    if (incident.getFaultType() === IncidentFaultType.IOT_CONNECTION_LOSS) hub?.markConnectionStatus(true, Clock.now());
    // Kỹ thuật viên đã sửa xong thiết bị: báo cho lớp IoT (bộ giả lập gỡ lỗi đã tiêm, thiết bị thật không cần làm gì).
    this.iotGateway.onDeviceRepaired(incident.getResourceId());
    incident.markResolved(Clock.now());
    incident.addLog(Clock.now(), 'Đã hoàn tất và khôi phục tài nguyên.');
    this.publish();
  }

  /** Ghi nhận báo hỏng của sinh viên khi trả xe (UC08 Alt 1). */
  recordStudentDamageReport(vehicle: SharedVehicle, hub: Hub | null, description: string, studentName: string): IncidentReport {
    return this.recordAutomaticIncident(
      hub,
      vehicle.getVehicleId(),
      ResourceType.SHARED_VEHICLE,
      IncidentFaultType.VEHICLE_DAMAGE,
      description || 'Sinh viên báo phương tiện hư hỏng khi trả xe.',
      `UC08 · ${studentName}`,
    );
  }

  private resourceBelongsToHub(hub: Hub, resourceId: string, type: ResourceType): boolean {
    // Bộ thu phát IoT của Hub (gateway cảm biến chỗ đỗ / cổng sạc) có mã GW-<hubId>.
    if (resourceId === `GW-${hub.getHubId()}`) return true;
    if (type === ResourceType.SHARED_VEHICLE) return this.vehicleService.findById(resourceId)?.getCurrentHub() === hub;
    if (type === ResourceType.CHARGING_POINT) return hub.findChargingPointById(resourceId) !== null;
    if (type === ResourceType.PARKING_SLOT) return hub.getParkingSlots().some((s) => s.getSlotCode() === resourceId);
    return false;
  }

  private requireIncident(id: string): IncidentReport {
    const incident = this.getIncidentById(id);
    if (!incident) throw new NotFoundError('sự cố', id);
    return incident;
  }

  private publish(): void {
    this.push.publish('incidents:update', { at: Clock.now() }, 'operators');
  }
}
