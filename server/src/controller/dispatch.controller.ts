import { Inject, Injectable } from '@nestjs/common';
import { DomainError, NotFoundError, ValidationFailedError } from '../common/exception/domain.error';
import { Clock } from '../common/util/clock';
import { datedCodeId } from '../common/util/id.util';
import { Alert, FieldStaff, Hub, SharedVehicle, TransferRequest } from '../domain/entities';
import { AlertType, IncidentFaultType, PriorityLevel, ResourceType, SharedVehicleStatus } from '../domain/enums';
import { SystemConfig } from '../domain/valueobjects';
import { TransferProposal } from '../service/dto/transfer-proposal';
import { HubService } from '../service/hub.service';
import { IncidentService } from '../service/incident.service';
import type { IIoTGateway } from '../service/interfaces';
import { NotificationService } from '../service/notification.service';
import { OverloadMonitorService } from '../service/overload-monitor.service';
import type { IPushChannel, IRepository } from '../service/port';
import { IOT_GATEWAY, PUSH_CHANNEL, TRANSFER_REPOSITORY } from '../service/tokens';
import { VehicleService } from '../service/vehicle.service';

export interface ConfirmOutcome {
  request: TransferRequest | null;
  /** UC15 Alt 4: xe vừa bị đặt/nhận, đã loại khỏi danh sách. */
  removedVehicleIds: string[];
  replacementVehicleIds: string[];
}

/** UC15, UC21: điều phối phương tiện giữa các Hub. */
@Injectable()
export class DispatchController {
  /** Chỗ đỗ đã giữ ở Hub đích theo từng yêu cầu điều chuyển. */
  private reservedSlotsByRequest = new Map<string, string[]>();

  constructor(
    @Inject(TRANSFER_REPOSITORY) private readonly transferRequests: IRepository<TransferRequest>,
    private readonly hubService: HubService,
    private readonly vehicleService: VehicleService,
    private readonly overloadMonitorService: OverloadMonitorService,
    private readonly incidentService: IncidentService,
    private readonly notificationService: NotificationService,
    @Inject(IOT_GATEWAY) private readonly iotGateway: IIoTGateway,
    @Inject(PUSH_CHANNEL) private readonly push: IPushChannel,
  ) {}

  /** UC15 bước 1–4 và Alt 2: dựng phương án từ cảnh báo. */
  buildProposalFromAlert(alertId: string): TransferProposal | null {
    const alert = this.overloadMonitorService.getAlertById(alertId);
    if (!alert) throw new NotFoundError('cảnh báo', alertId);
    const hub = alert.getHub();
    if (alert.getType() === AlertType.PARKING_NEAR_FULL) {
      const target = this.hubService.findNearestTargetHub(hub);
      return target ? this.buildProposal(hub, target) : null;
    }
    const source = this.hubService.findNearestSurplusHub(hub);
    return source ? this.buildProposal(source, hub) : null;
  }

  /** UC15 Alt 1: tạo yêu cầu thủ công từ hai Hub do người vận hành chọn. */
  buildManualProposal(sourceHubId: string, targetHubId: string): TransferProposal | null {
    const source = this.requireHub(sourceHubId);
    const target = this.requireHub(targetHubId);
    if (source === target) throw new DomainError('SAME_HUB', 'Hub nguồn và Hub đích phải khác nhau.', 422);
    return this.buildProposal(source, target);
  }

  /** UC15 Alt 3: đổi Hub hoặc thêm bớt xe, kiểm tra hợp lệ và tính lại dự báo. */
  modifyProposal(sourceHubId: string, targetHubId: string, selectedVehicleIds: string[]): TransferProposal {
    const proposal = this.buildManualProposal(sourceHubId, targetHubId);
    if (!proposal) throw new DomainError('NO_ELIGIBLE_VEHICLE', 'Hub nguồn không có xe Sẵn sàng đủ pin.', 409);
    const errors: string[] = [];
    for (const id of selectedVehicleIds) {
      const v = this.vehicleService.findById(id);
      if (!v || v.getCurrentHub() !== proposal.getSourceHub()) errors.push(`Xe ${id} không thuộc Hub nguồn.`);
      else if (!v.isEligibleForTransfer(SystemConfig.MIN_RENTAL_BATTERY_PCT)) errors.push(`Xe ${id} không đủ điều kiện điều chuyển.`);
    }
    if (selectedVehicleIds.length > proposal.getTargetHub().getFreeParkingSlotCount()) {
      errors.push(`Số xe vượt số chỗ trống của ${proposal.getTargetHub().getName()} (${proposal.getTargetHub().getFreeParkingSlotCount()} chỗ).`);
    }
    if (errors.length) throw new ValidationFailedError(errors);
    proposal.recalculateProjection(selectedVehicleIds.length);
    return proposal;
  }

  /**
   * UC15 bước 6–10: kiểm tra lại trạng thái mới nhất, tạo yêu cầu, giữ xe và chỗ đỗ,
   * gửi thông báo cho kỹ thuật viên và chuyển cảnh báo sang Đang xử lý.
   */
  confirmTransfer(
    proposal: TransferProposal,
    selectedVehicleIds: string[],
    priority: PriorityLevel,
    staffId: string,
    relatedAlertId: string | null,
  ): ConfirmOutcome {
    const source = proposal.getSourceHub();
    const target = proposal.getTargetHub();
    if (selectedVehicleIds.length === 0) throw new DomainError('NO_VEHICLE_SELECTED', 'Chọn ít nhất một xe để điều chuyển.', 422);
    const staff = this.notificationService.findStaffById(staffId);
    if (!staff) throw new DomainError('STAFF_REQUIRED', 'Chọn kỹ thuật viên hiện trường thực hiện.', 422);
    if (source.isDataStale(Clock.now(), SystemConfig.STALE_TELEMETRY_SECONDS) || target.isDataStale(Clock.now(), SystemConfig.STALE_TELEMETRY_SECONDS)) {
      throw new DomainError('STATE_UNVERIFIABLE', 'Chưa thể xác minh trạng thái mới nhất do mất kết nối dữ liệu.', 503);
    }

    const vehicles = selectedVehicleIds.map((id) => this.vehicleService.findById(id));
    const removed = selectedVehicleIds.filter((id, i) => {
      const v = vehicles[i];
      return !v || v.getCurrentHub() !== source || !v.isEligibleForTransfer(SystemConfig.MIN_RENTAL_BATTERY_PCT);
    });
    if (removed.length > 0) {
      const replacements = this.vehicleService
        .getEligibleTransferVehicles(source, SystemConfig.MIN_RENTAL_BATTERY_PCT)
        .filter((v) => !selectedVehicleIds.includes(v.getVehicleId()))
        .slice(0, removed.length)
        .map((v) => v.getVehicleId());
      return { request: null, removedVehicleIds: removed, replacementVehicleIds: replacements };
    }
    if (target.getFreeParkingSlotCount() < selectedVehicleIds.length) {
      throw new DomainError('TARGET_HUB_FULL', `${target.getName()} chỉ còn ${target.getFreeParkingSlotCount()} chỗ trống.`, 409, {
        freeSlots: target.getFreeParkingSlotCount(),
        alternatives: this.hubService.suggestAlternativesAround(target, ResourceType.PARKING_SLOT).map((r) => r.getHub().getHubId()),
      });
    }

    const alert = relatedAlertId ? this.overloadMonitorService.getAlertById(relatedAlertId) : null;
    const chosen = vehicles as SharedVehicle[];
    chosen.forEach((v) => v.markPendingTransfer());
    const slots = chosen.map(() => target.reserveParkingSlot()!.getSlotId());
    const request = new TransferRequest(datedCodeId('DP'), source, target, chosen, priority, staff, alert, Clock.now());
    this.transferRequests.save(request);
    this.reservedSlotsByRequest.set(request.getRequestId(), slots);
    this.markRelatedAlertsInProgress(source, target, alert);
    this.notificationService.sendTransferAssignment(staff, request);
    this.push.publish('dispatch:update', { requestId: request.getRequestId(), at: Clock.now() }, 'operators');
    return { request, removedVehicleIds: [], replacementVehicleIds: [] };
  }

  /**
   * UC15 Alt 5 và Exception 6: nhân viên báo kết quả. Hệ thống đối chiếu vị trí từng xe qua IoT (AUTO-01),
   * gán xe về Hub đích, trả xe chưa chuyển về Hub nguồn và giải phóng chỗ đã giữ.
   */
  reportTransferCompletion(requestId: string, success: boolean, damagedVehicleIds: string[]): void {
    const request = this.transferRequests.findById(requestId);
    if (!request) throw new NotFoundError('yêu cầu điều chuyển', requestId);
    if (!request.isPending()) throw new DomainError('TRANSFER_ALREADY_CLOSED', 'Yêu cầu đã được đóng.', 409);
    const source = request.getSourceHub();
    const target = request.getTargetHub();
    const slots = [...(this.reservedSlotsByRequest.get(requestId) ?? [])];
    const vehicles = request.getVehicles();
    const positions = success ? this.iotGateway.confirmVehicleLocations(vehicles.map((v) => v.getVehicleId())) : vehicles.map(() => null);

    vehicles.forEach((v, i) => {
      const damaged = damagedVehicleIds.includes(v.getVehicleId());
      const arrived = !damaged && positions[i] !== null && target.containsLocation(positions[i]!);
      if (arrived) {
        source.undockVehicle(v.getVehicleId());
        const slotId = slots.shift();
        if (slotId) target.releaseParkingSlot(slotId);
        target.dockVehicle(v);
        v.releaseToHub(target, SystemConfig.MIN_RENTAL_BATTERY_PCT);
        request.recordMoved(v.getVehicleId());
        return;
      }
      // Xe chưa chuyển: về lại Sẵn sàng tại Hub nguồn.
      if (v.getStatus() === SharedVehicleStatus.PENDING_TRANSFER) v.releaseToHub(source, SystemConfig.MIN_RENTAL_BATTERY_PCT);
      if (damaged) {
        v.markNeedsInspection();
        this.incidentService.recordAutomaticIncident(source, v.getVehicleId(), ResourceType.SHARED_VEHICLE, IncidentFaultType.VEHICLE_DAMAGE,
          `Xe ${v.getVehicleId()} gặp sự cố khi điều chuyển ${requestId}.`, `UC15 · ${request.getAssignedStaff().getFullName()}`);
      }
    });
    slots.forEach((slotId) => target.releaseParkingSlot(slotId));
    this.reservedSlotsByRequest.delete(requestId);

    if (request.getMovedVehicleIds().length === vehicles.length) request.complete(Clock.now());
    else request.markPartialOrFailed(Clock.now());

    this.overloadMonitorService.onHubStateUpdated(source);
    this.overloadMonitorService.onHubStateUpdated(target);
    this.reopenUnresolvedAlerts(request.getRelatedAlert());
    this.push.publish('dispatch:update', { requestId, at: Clock.now() }, 'operators');
  }

  getActiveTransferRequests(): TransferRequest[] {
    return this.getAllTransferRequests().filter((r) => r.isPending());
  }

  getAllTransferRequests(): TransferRequest[] {
    return this.transferRequests.findAll().sort((a, b) => b.getCreatedAt().getTime() - a.getCreatedAt().getTime());
  }

  getTransferRequest(requestId: string): TransferRequest {
    const r = this.transferRequests.findById(requestId);
    if (!r) throw new NotFoundError('yêu cầu điều chuyển', requestId);
    return r;
  }

  getAvailableFieldStaff(): FieldStaff[] {
    return this.notificationService.getAvailableFieldStaff();
  }

  reset(): void {
    this.reservedSlotsByRequest.clear();
  }

  /** Số xe cần chuyển để đưa cả hai Hub về dưới ngưỡng cảnh báo, kèm biên an toàn (UC15 bước 3). */
  private buildProposal(source: Hub, target: Hub): TransferProposal | null {
    const min = SystemConfig.MIN_RENTAL_BATTERY_PCT;
    const candidates = this.vehicleService.getEligibleTransferVehicles(source, min);
    if (candidates.length === 0) return null;
    const cap = target.getTotalParkingCapacity();
    const needForTarget = Math.max(0, Math.ceil(cap * SystemConfig.VEHICLE_SHORTAGE_THRESHOLD * 1.5) - target.getAvailableVehicleCount(min));
    const srcUsed = source.getTotalParkingCapacity() - source.getFreeParkingSlotCount();
    const needForSource = Math.max(0, srcUsed - Math.floor(source.getTotalParkingCapacity() * (SystemConfig.PARKING_OVERLOAD_THRESHOLD - 0.05)));
    const wanted = Math.max(needForTarget, needForSource, 1);
    const count = Math.min(wanted, candidates.length, target.getFreeParkingSlotCount());
    return count > 0 ? new TransferProposal(source, target, count, candidates) : null;
  }

  private markRelatedAlertsInProgress(source: Hub, target: Hub, alert: Alert | null): void {
    alert?.markInProgress();
    this.overloadMonitorService
      .getActiveAlerts()
      .filter(
        (a) =>
          (a.getHub() === source && a.getType() === AlertType.PARKING_NEAR_FULL) ||
          (a.getHub() === target && a.getType() === AlertType.VEHICLE_SHORTAGE),
      )
      .forEach((a) => a.markInProgress());
  }

  private reopenUnresolvedAlerts(alert: Alert | null): void {
    if (alert && !alert.isClosed() && this.getActiveTransferRequests().every((r) => r.getRelatedAlert() !== alert)) alert.reopen();
  }

  private requireHub(hubId: string): Hub {
    const hub = this.hubService.getHubById(hubId);
    if (!hub) throw new NotFoundError('Hub', hubId);
    return hub;
  }
}
