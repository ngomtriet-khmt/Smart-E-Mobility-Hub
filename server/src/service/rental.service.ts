import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../common/exception/domain.error';
import { Clock } from '../common/util/clock';
import { codeId } from '../common/util/id.util';
import { Hub, RentalSession, SharedVehicle, Student, VehicleReservation } from '../domain/entities';
import { IncidentFaultType, RentalStatus, ResourceType, SharedVehicleStatus, VehicleType } from '../domain/enums';
import { SystemConfig, TelemetryRecord, TripSummary } from '../domain/valueobjects';
import { ChargingService } from './charging.service';
import { HubService } from './hub.service';
import { IncidentService } from './incident.service';
import type { IIoTGateway } from './interfaces';
import type { IRepository, IResourceLock } from './port';
import { ReservationService } from './reservation.service';
import { IOT_GATEWAY, RENTAL_REPOSITORY, RESOURCE_LOCK } from './tokens';

export interface ReturnOutcome {
  summary: TripSummary;
  lockFailed: boolean;
  finalStatus: SharedVehicleStatus;
  queuedForCharging: boolean;
}

/** Quản lý phiên thuê và lịch sử chuyến đi – UC07, UC08. */
@Injectable()
export class RentalService {
  /** Số lần đã gửi lệnh khóa theo phiên thuê (MAX_IOT_RETRIES = 1 → tối đa 2 lần). */
  private lockAttempts = new Map<string, { count: number; firstConfirmAt: Date }>();
  private lastUnlockAttempts = new Map<string, number>();

  constructor(
    @Inject(RENTAL_REPOSITORY) private readonly rentals: IRepository<RentalSession>,
    @Inject(IOT_GATEWAY) private readonly iotGateway: IIoTGateway,
    private readonly hubService: HubService,
    private readonly reservationService: ReservationService,
    private readonly chargingService: ChargingService,
    private readonly incidentService: IncidentService,
    @Inject(RESOURCE_LOCK) private readonly lock: IResourceLock,
  ) {}

  hasOpenRental(studentId: string): boolean {
    return this.getOpenRentalByStudent(studentId) !== null;
  }

  getOpenRentalByStudent(studentId: string): RentalSession | null {
    return this.rentals.findAll().find((r) => r.getStatus() === RentalStatus.ONGOING && r.getStudent().getUserId() === studentId) ?? null;
  }

  getRentalById(rentalId: string): RentalSession | null {
    return this.rentals.findById(rentalId);
  }

  getActiveRentals(): RentalSession[] {
    return this.rentals.findAll().filter((r) => r.getStatus() === RentalStatus.ONGOING);
  }

  getLastUnlockAttempts(vehicleId: string): number {
    return this.lastUnlockAttempts.get(vehicleId) ?? 0;
  }

  /**
   * UC07 bước 7–9: giữ xe tạm thời, gửi lệnh mở khóa (gửi lại tối đa MAX_IOT_RETRIES lần),
   * tạo phiên thuê khi mở khóa thành công.
   */
  executePickup(student: Student, vehicle: SharedVehicle, reservation: VehicleReservation | null): RentalSession | null {
    const key = `vehicle:${vehicle.getVehicleId()}`;
    if (!this.lock.tryAcquire(key, 15_000)) {
      throw new DomainError('VEHICLE_JUST_TAKEN', 'Xe vừa được người khác nhận hoặc đặt.', 409);
    }
    try {
      const hub = vehicle.getCurrentHub();
      const ownReservation = reservation && reservation.isActive() && reservation.getVehicle() === vehicle;
      const stillOk =
        hub !== null &&
        vehicle.getBatteryLevel() >= SystemConfig.MIN_RENTAL_BATTERY_PCT &&
        (ownReservation
          ? vehicle.getStatus() === SharedVehicleStatus.RESERVED
          : vehicle.getStatus() === SharedVehicleStatus.AVAILABLE && !this.reservationService.hasValidReservationForVehicle(vehicle.getVehicleId()));
      if (!stillOk || !hub) {
        throw new DomainError('VEHICLE_JUST_TAKEN', 'Xe vừa được người khác nhận hoặc đặt trong lúc bạn xác nhận.', 409);
      }

      let attempts = 0;
      let success = false;
      while (attempts <= SystemConfig.MAX_IOT_RETRIES && !success) {
        attempts++;
        success = this.iotGateway.sendUnlockCommand(vehicle.getVehicleId(), vehicle.getSmartLockId()).isSuccess();
      }
      this.lastUnlockAttempts.set(vehicle.getVehicleId(), attempts);

      if (!success) {
        // UC07 Exception 6: hủy giữ xe, đánh dấu Cần kiểm tra, báo sự cố (AUTO-07).
        if (ownReservation) reservation!.cancel();
        vehicle.markNeedsInspection();
        this.incidentService.recordAutomaticIncident(
          hub,
          vehicle.getVehicleId(),
          ResourceType.SHARED_VEHICLE,
          IncidentFaultType.LOCK_UNLOCK_FAILURE,
          `Mở khóa ${vehicle.getVehicleId()} thất bại sau ${attempts} lần gửi lệnh (khóa ${vehicle.getSmartLockId()}).`,
        );
        return null;
      }

      hub.undockVehicle(vehicle.getVehicleId());
      vehicle.startUse();
      if (ownReservation) reservation!.fulfill();
      const session = new RentalSession(codeId('CT', 5), student, vehicle, hub, ownReservation ? reservation : null, Clock.now());
      student.setActiveRental(session);
      this.rentals.save(session);
      return session;
    } finally {
      this.lock.release(key);
    }
  }

  /** UC08 bước 3–4: lấy vị trí, mức pin, trạng thái xe; gửi lại một lần nếu IoT không phản hồi. */
  requestReturnTelemetry(vehicleId: string): TelemetryRecord | null {
    for (let attempt = 0; attempt <= SystemConfig.MAX_IOT_RETRIES; attempt++) {
      const record = this.iotGateway.getVehicleTelemetry(vehicleId);
      if (record) return record;
    }
    return null;
  }

  /** Ước tính quãng đường từ thời gian sử dụng (dữ liệu giả lập: tốc độ trung bình × hệ số sử dụng). */
  estimateDistanceKm(rental: RentalSession, now: Date): number {
    const speed = rental.getVehicle().getVehicleType() === VehicleType.E_BIKE ? 12 : 20;
    return Math.round(((rental.getElapsedMinutes(now) / 60) * speed * 0.45 + 0.3) * 10) / 10;
  }

  /**
   * UC08 bước 8–12: gửi lệnh khóa. Lần đầu thất bại → yêu cầu đặt lại xe (Alt 2).
   * Lần thứ hai thất bại → kết thúc chuyến tại thời điểm xác nhận, xe Cần kiểm tra, báo sự cố (Exception 5).
   */
  executeReturn(rental: RentalSession, returnHub: Hub, isDamaged: boolean, damageDesc: string | null): ReturnOutcome {
    if (rental.getStatus() !== RentalStatus.ONGOING) {
      throw new DomainError('RENTAL_ALREADY_ENDED', 'Chuyến đi đã kết thúc.', 409);
    }
    const vehicle = rental.getVehicle();
    const state = this.lockAttempts.get(rental.getRentalId()) ?? { count: 0, firstConfirmAt: Clock.now() };
    if (!returnHub.hasFreeParkingSlot()) {
      throw new DomainError('HUB_FULL', `${returnHub.getName()} vừa hết chỗ đỗ.`, 409, {
        alternatives: this.hubService.suggestAlternativesAround(returnHub, ResourceType.PARKING_SLOT).map((r) => r.getHub().getHubId()),
      });
    }

    state.count++;
    this.lockAttempts.set(rental.getRentalId(), state);
    const locked = this.iotGateway.sendLockCommand(vehicle.getVehicleId(), vehicle.getSmartLockId()).isSuccess();
    const maxAttempts = 1 + SystemConfig.MAX_IOT_RETRIES;
    if (!locked && state.count < maxAttempts) {
      throw new DomainError('LOCK_FAILED_RETRY', 'Khóa xe thất bại. Hãy đặt lại xe vào đúng vị trí đỗ rồi thử lại.', 409, {
        attempt: state.count,
        maxAttempts,
      });
    }

    const endAt = locked ? Clock.now() : state.firstConfirmAt;
    rental.updateDistance(this.estimateDistanceKm(rental, endAt) - rental.getDistanceKm());
    rental.complete(endAt, returnHub, !locked);
    returnHub.dockVehicle(vehicle);
    vehicle.releaseToHub(returnHub, SystemConfig.MIN_RENTAL_BATTERY_PCT);
    let queuedForCharging = false;

    if (!locked) {
      vehicle.markNeedsInspection();
      this.incidentService.recordAutomaticIncident(
        returnHub,
        vehicle.getVehicleId(),
        ResourceType.SHARED_VEHICLE,
        IncidentFaultType.LOCK_UNLOCK_FAILURE,
        `Khóa ${vehicle.getVehicleId()} thất bại ${state.count}/${maxAttempts} lần khi trả xe tại ${returnHub.getName()}.`,
      );
    } else if (isDamaged) {
      vehicle.markNeedsInspection();
      this.incidentService.recordStudentDamageReport(vehicle, returnHub, damageDesc ?? '', rental.getStudent().getFullName());
    } else if (this.incidentService.hasPendingInspection(vehicle.getVehicleId())) {
      // UC14: sự cố của xe được xử lý khi xe đang trong chuyến đi → kiểm tra ngay khi xe về Hub.
      vehicle.markNeedsInspection();
    } else if (vehicle.getStatus() === SharedVehicleStatus.NEEDS_CHARGING) {
      // AUTO-06: pin dưới 20% → Cần sạc và vào hàng đợi sạc của Hub.
      this.chargingService.enqueueLowBatteryVehicle(vehicle, returnHub);
      queuedForCharging = true;
    }

    rental.getStudent().setActiveRental(null);
    this.lockAttempts.delete(rental.getRentalId());
    this.rentals.save(rental);
    return { summary: rental.toTripSummary(), lockFailed: !locked, finalStatus: vehicle.getStatus(), queuedForCharging };
  }

  getStudentTripHistory(studentId: string): RentalSession[] {
    return this.rentals
      .findAll()
      .filter((r) => r.getStudent().getUserId() === studentId && r.getStatus() === RentalStatus.COMPLETED)
      .sort((a, b) => (b.getEndTime()?.getTime() ?? 0) - (a.getEndTime()?.getTime() ?? 0));
  }

  getLockAttemptCount(rentalId: string): number {
    return this.lockAttempts.get(rentalId)?.count ?? 0;
  }

  reset(): void {
    this.lockAttempts.clear();
    this.lastUnlockAttempts.clear();
  }
}
