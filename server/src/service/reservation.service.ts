import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../common/util/clock';
import { codeId } from '../common/util/id.util';
import {
  ChargingRequest,
  Hub,
  ParkingReservation,
  PrivateVehicle,
  Reservation,
  SharedVehicle,
  Student,
  VehicleReservation,
} from '../domain/entities';
import { ReservationStatus, ResourceType } from '../domain/enums';
import { SystemConfig, TimeSlot } from '../domain/valueobjects';
import { AllocationResult } from './dto/allocation-result';
import { HubService } from './hub.service';
import type { IRepository, IResourceLock } from './port';
import { RESERVATION_REPOSITORY, RESOURCE_LOCK } from './tokens';
import { VehicleService } from './vehicle.service';

const LOCK_TTL_MS = 5_000;

/** Xử lý đặt trước đồng thời – UC03–UC07, UC16, AUTO-05. */
@Injectable()
export class ReservationService {
  constructor(
    @Inject(RESERVATION_REPOSITORY) private readonly reservations: IRepository<Reservation>,
    private readonly hubService: HubService,
    private readonly vehicleService: VehicleService,
    @Inject(RESOURCE_LOCK) private readonly lock: IResourceLock,
  ) {}

  getAll(): Reservation[] {
    return this.reservations.findAll();
  }

  findById(reservationId: string): Reservation | null {
    return this.reservations.findById(reservationId);
  }

  hasValidReservationForVehicle(vehicleId: string): boolean {
    return this.findActiveVehicleReservation(vehicleId) !== null;
  }

  findActiveVehicleReservation(vehicleId: string): VehicleReservation | null {
    return (
      (this.reservations
        .findAll()
        .find((r) => r instanceof VehicleReservation && r.isActive() && r.getVehicle().getVehicleId() === vehicleId) as
        | VehicleReservation
        | undefined) ?? null
    );
  }

  /** Đơn đặt xe còn hiệu lực của sinh viên (mỗi sinh viên tối đa một đơn đặt xe). */
  findActiveReservationByStudent(studentId: string): Reservation | null {
    return (
      this.reservations
        .findAll()
        .find((r) => r instanceof VehicleReservation && r.isActive() && r.getStudent().getUserId() === studentId) ?? null
    );
  }

  findReservationsByStudent(studentId: string): Reservation[] {
    return this.reservations
      .findAll()
      .filter((r) => r.getStudent().getUserId() === studentId)
      .sort((a, b) => b.getCreatedAt().getTime() - a.getCreatedAt().getTime());
  }

  /** Dữ liệu Hub phải còn mới thì mới xác minh được tài nguyên (UC03 Exception 3). */
  private isHubVerifiable(hub: Hub): boolean {
    return !hub.isDataStale(Clock.now(), SystemConfig.STALE_TELEMETRY_SECONDS);
  }

  /**
   * UC04: kiểm tra lại trạng thái mới nhất và giữ xe một cách nguyên tử.
   * Khóa có thời hạn theo mã xe bảo đảm hai sinh viên không cùng đặt một xe (AD-4).
   */
  createVehicleReservation(student: Student, hub: Hub, vehicle: SharedVehicle): AllocationResult {
    if (!this.isHubVerifiable(hub)) {
      return AllocationResult.unverified('Chưa thể xác minh trạng thái xe do mất dữ liệu từ Hub. Vui lòng thử lại.');
    }
    if (this.findActiveReservationByStudent(student.getUserId())) {
      return AllocationResult.unavailable('Bạn đang có một đơn đặt xe còn hiệu lực.');
    }
    const key = `vehicle:${vehicle.getVehicleId()}`;
    if (!this.lock.tryAcquire(key, LOCK_TTL_MS)) {
      return AllocationResult.unavailable('Xe vừa được người khác đặt. Vui lòng chọn xe khác.', this.hubService.suggestAlternativesAround(hub, ResourceType.SHARED_VEHICLE));
    }
    try {
      const stillAvailable =
        vehicle.getCurrentHub() === hub &&
        vehicle.isAvailableForBooking(SystemConfig.MIN_RENTAL_BATTERY_PCT) &&
        !this.hasValidReservationForVehicle(vehicle.getVehicleId());
      if (!stillAvailable) {
        return AllocationResult.unavailable(
          'Xe vừa được người khác đặt hoặc không còn khả dụng. Vui lòng chọn xe khác.',
          this.hubService.suggestAlternativesAround(hub, ResourceType.SHARED_VEHICLE),
        );
      }
      vehicle.reserveForBooking();
      const reservation = new VehicleReservation(codeId('DX', 5), student, hub, vehicle, Clock.now());
      this.reservations.save(reservation);
      return AllocationResult.success(reservation, `Xe ${vehicle.getVehicleId()} đã được giữ ${SystemConfig.HOLD_DURATION_MINUTES} phút.`);
    } finally {
      this.lock.release(key);
    }
  }

  /** UC05: giữ một chỗ đỗ cho xe cá nhân. */
  createParkingReservation(student: Student, hub: Hub, privateVehicle: PrivateVehicle | null, arrivalTime: Date): AllocationResult {
    if (!this.isHubVerifiable(hub)) {
      return AllocationResult.unverified('Chưa thể xác minh chỗ đỗ do mất dữ liệu từ Hub. Vui lòng thử lại.');
    }
    // Tiền điều kiện 3 (TC-UC05-14): sinh viên không giữ hai chỗ đỗ trùng thời gian.
    // Mỗi đơn giữ chỗ từ giờ đến tới giờ đến + 15 phút, hai khoảng giao nhau là trùng.
    const holdMs = SystemConfig.HOLD_DURATION_MINUTES * 60_000;
    const clash = this.reservations
      .findAll()
      .find(
        (r) =>
          r instanceof ParkingReservation &&
          r.isActive() &&
          r.getStudent() === student &&
          Math.abs(r.getArrivalTime().getTime() - arrivalTime.getTime()) < holdMs,
      ) as ParkingReservation | undefined;
    if (clash) {
      return AllocationResult.unavailable(
        `Bạn đã có đơn đặt chỗ ${clash.getReservationId()} trùng thời gian (${clash.getParkingSlot()?.getSlotCode() ?? ''} tại ${clash.getHub().getName()}). Hãy dùng hoặc hủy đơn đó trước.`,
      );
    }

    const key = `parking:${hub.getHubId()}`;
    if (!this.lock.tryAcquire(key, LOCK_TTL_MS)) {
      return AllocationResult.unavailable('Hub đang xử lý yêu cầu khác, vui lòng thử lại.');
    }
    try {
      const slot = hub.reserveParkingSlot();
      if (!slot) {
        return AllocationResult.unavailable('Hub vừa hết chỗ đỗ.', this.hubService.suggestAlternativesAround(hub, ResourceType.PARKING_SLOT));
      }
      const reservation = new ParkingReservation(codeId('DC', 5), student, hub, privateVehicle, arrivalTime, Clock.now());
      reservation.assignSlot(slot);
      this.reservations.save(reservation);
      return AllocationResult.success(reservation, `Đã giữ chỗ ${slot.getSlotCode()} tại ${hub.getName()}.`);
    } finally {
      this.lock.release(key);
    }
  }

  /** UC06: đăng ký khung giờ sạc, yêu cầu ở trạng thái Chờ phê duyệt. */
  registerChargingRequest(student: Student, hub: Hub, privateVehicle: PrivateVehicle, date: string, slot: TimeSlot): AllocationResult {
    if (!this.isHubVerifiable(hub)) {
      return AllocationResult.unverified('Chưa thể xác minh lịch sạc do mất dữ liệu từ Hub. Vui lòng thử lại.');
    }
    const duplicate = this.reservations
      .findAll()
      .some(
        (r) =>
          r instanceof ChargingRequest &&
          r.isActive() &&
          r.getPrivateVehicle().getVehicleId() === privateVehicle.getVehicleId() &&
          r.getTimeSlot().overlapsWith(slot),
      );
    if (duplicate) return AllocationResult.unavailable('Xe này đã có lịch sạc trùng khung giờ.');

    const key = `charging:${hub.getHubId()}`;
    if (!this.lock.tryAcquire(key, LOCK_TTL_MS)) {
      return AllocationResult.unavailable('Hub đang xử lý yêu cầu khác, vui lòng thử lại.');
    }
    try {
      if (this.countFreePointsForSlot(hub, slot) <= 0) {
        return AllocationResult.unavailable(
          'Khung giờ vừa hết suất sạc.',
          this.hubService.suggestAlternativesAround(hub, ResourceType.CHARGING_POINT),
        );
      }
      const request = new ChargingRequest(codeId('DS', 5), student, hub, privateVehicle, date, slot, Clock.now());
      this.reservations.save(request);
      return AllocationResult.success(request, 'Đã gửi đăng ký sạc, chờ Đơn vị vận hành phê duyệt.');
    } finally {
      this.lock.release(key);
    }
  }

  /** Số lượt sạc của lịch hiện hành chiếm cổng trong khung giờ (do ChargingService cung cấp, tránh phụ thuộc vòng). */
  private scheduledOccupancy: (hub: Hub, slot: TimeSlot) => number = () => 0;

  setScheduledOccupancyProvider(provider: (hub: Hub, slot: TimeSlot) => number): void {
    this.scheduledOccupancy = provider;
  }

  /**
   * Số cổng sạc còn suất trong khung giờ = cổng hoạt động − đăng ký sạc trùng khung giờ
   * − lượt sạc xe dùng chung trong lịch hiện hành trùng khung giờ.
   */
  countFreePointsForSlot(hub: Hub, slot: TimeSlot): number {
    const overlapping = this.reservations
      .findAll()
      .filter((r) => r instanceof ChargingRequest && r.isActive() && r.getHub() === hub && r.getTimeSlot().overlapsWith(slot)).length;
    return hub.getOperationalChargingPoints().length - overlapping - this.scheduledOccupancy(hub, slot);
  }

  cancelReservation(reservationId: string): void {
    this.reservations.findById(reservationId)?.cancel();
  }

  /** AUTO-05: chuyển đơn quá hạn sang Hết hạn và giải phóng tài nguyên. */
  expireOverdueReservations(currentTime: Date): Reservation[] {
    const expired: Reservation[] = [];
    for (const r of this.reservations.findAll()) {
      if (r.isExpired(currentTime)) {
        r.expire();
        expired.push(r);
      }
    }
    return expired;
  }

  getPendingChargingRequests(hubId: string | null = null): ChargingRequest[] {
    return this.reservations
      .findAll()
      .filter(
        (r): r is ChargingRequest =>
          r instanceof ChargingRequest &&
          r.getStatus() === ReservationStatus.PENDING_APPROVAL &&
          (!hubId || r.getHub().getHubId() === hubId),
      );
  }

  /** Đơn đặt xe còn hiệu lực theo xe, dùng làm "lịch sử dụng sắp tới" cho AUTO-02. */
  getUpcomingVehicleBookings(): Map<string, Date> {
    const map = new Map<string, Date>();
    for (const r of this.reservations.findAll()) {
      if (r instanceof VehicleReservation && r.isActive()) map.set(r.getVehicle().getVehicleId(), r.getExpiresAt());
    }
    return map;
  }

  save(reservation: Reservation): void {
    this.reservations.save(reservation);
  }
}
