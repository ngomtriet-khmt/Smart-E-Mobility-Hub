import { Injectable } from '@nestjs/common';
import { DomainError, NotFoundError } from '../common/exception/domain.error';
import { Clock } from '../common/util/clock';
import { addMinutes, toDateKey } from '../common/util/time.util';
import { Hub, Student } from '../domain/entities';
import { ResourceType } from '../domain/enums';
import { SystemConfig, TimeSlot, ValidationResult } from '../domain/valueobjects';
import { AllocationResult } from '../service/dto/allocation-result';
import { ChargingService } from '../service/charging.service';
import { countAvailableResource } from '../service/hub-resource.util';
import { HubService } from '../service/hub.service';
import { RentalService } from '../service/rental.service';
import { ReservationService } from '../service/reservation.service';
import { VehicleService } from '../service/vehicle.service';

/** UC03–UC06: đặt trước tài nguyên. */
@Injectable()
export class ReservationController {
  constructor(
    private readonly reservationService: ReservationService,
    private readonly hubService: HubService,
    private readonly vehicleService: VehicleService,
    private readonly chargingService: ChargingService,
    private readonly rentalService: RentalService,
  ) {}

  /** UC03 tiền điều kiện 3: không có yêu cầu đặt trước xung đột. */
  startReservation(type: ResourceType, studentId: string): void {
    if (type === ResourceType.SHARED_VEHICLE) {
      if (this.rentalService.hasOpenRental(studentId)) {
        throw new DomainError('OPEN_RENTAL_EXISTS', 'Bạn đang có chuyến đi chưa kết thúc, hãy trả xe trước khi đặt xe mới.', 409);
      }
      if (this.reservationService.findActiveReservationByStudent(studentId)) {
        throw new DomainError('ACTIVE_RESERVATION_EXISTS', 'Bạn đang có một đơn đặt xe còn hiệu lực.', 409);
      }
    }
  }

  checkResourceAvailability(hubId: string, resourceId: string | null, type: ResourceType): boolean {
    const hub = this.requireHub(hubId);
    if (type === ResourceType.SHARED_VEHICLE && resourceId) {
      return this.vehicleService.isVehicleAvailable(resourceId, SystemConfig.MIN_RENTAL_BATTERY_PCT) && !this.reservationService.hasValidReservationForVehicle(resourceId);
    }
    return countAvailableResource(hub, type) > 0;
  }

  loadAvailableTimeSlots(hubId: string, date: string): { slot: TimeSlot; freePoints: number }[] {
    const hub = this.requireHub(hubId);
    return this.chargingService.getAvailableTimeSlots(hubId, date).map((slot) => ({ slot, freePoints: this.chargingService.countAvailablePoints(hub, slot) }));
  }

  /** UC05: giờ đến phải ở tương lai và trong vòng 24 giờ tới. */
  validateParkingRequest(hubId: string, arrivalTime: Date): ValidationResult {
    this.requireHub(hubId);
    const result = ValidationResult.ok();
    const now = Clock.now();
    if (Number.isNaN(arrivalTime.getTime())) result.addError('Giờ đến không hợp lệ.', 'arrivalTime');
    else if (arrivalTime < addMinutes(now, -1)) result.addError('Giờ đến phải sau thời điểm hiện tại.', 'arrivalTime');
    else if (arrivalTime > addMinutes(now, 24 * 60)) result.addError('Chỉ đặt chỗ trước tối đa 24 giờ.', 'arrivalTime');
    return result;
  }

  validateChargingRequest(hubId: string, date: string, slot: TimeSlot | null): ValidationResult {
    const hub = this.requireHub(hubId);
    const result = ValidationResult.ok();
    if (!slot) {
      result.addError('Vui lòng chọn một khung giờ sạc.', 'slot');
      return result;
    }
    const today = toDateKey(Clock.now());
    if (date < today) result.addError('Ngày sạc không hợp lệ.', 'date');
    if (slot.getStartTime() < Clock.now()) result.addError('Khung giờ đã qua.', 'slot');
    if (this.chargingService.countAvailablePoints(hub, slot) <= 0) result.addError('Khung giờ đã hết suất sạc.', 'slot');
    return result;
  }

  submitVehicleReservation(student: Student, hubId: string, vehicleId: string): AllocationResult {
    this.startReservation(ResourceType.SHARED_VEHICLE, student.getUserId());
    const hub = this.requireHub(hubId);
    const vehicle = this.vehicleService.findById(vehicleId);
    if (!vehicle) throw new NotFoundError('xe', vehicleId);
    return this.reservationService.createVehicleReservation(student, hub, vehicle);
  }

  submitParkingReservation(student: Student, hubId: string, privateVehicleId: string | null, arrivalTime: Date): AllocationResult {
    const hub = this.requireHub(hubId);
    const validation = this.validateParkingRequest(hubId, arrivalTime);
    if (!validation.isValid()) return AllocationResult.unavailable(validation.getErrors().join(' '));
    const pv = privateVehicleId ? this.vehicleService.findPrivateVehicleById(privateVehicleId) : null;
    if (pv && pv.getOwner() !== student) throw new DomainError('FORBIDDEN', 'Xe cá nhân không thuộc tài khoản của bạn.', 403);
    return this.reservationService.createParkingReservation(student, hub, pv, arrivalTime);
  }

  submitChargingRegistration(student: Student, hubId: string, privateVehicleId: string, date: string, slot: TimeSlot): AllocationResult {
    const hub: Hub = this.requireHub(hubId);
    const pv = this.vehicleService.findPrivateVehicleById(privateVehicleId);
    if (!pv || pv.getOwner() !== student) throw new DomainError('FORBIDDEN', 'Xe cá nhân không thuộc tài khoản của bạn.', 403);
    const validation = this.validateChargingRequest(hubId, date, slot);
    if (!validation.isValid()) return AllocationResult.unavailable(validation.getErrors().join(' '));
    return this.reservationService.registerChargingRequest(student, hub, pv, date, slot);
  }

  cancelReservation(student: Student, reservationId: string): void {
    const reservation = this.reservationService.findById(reservationId);
    if (!reservation) throw new NotFoundError('đơn đặt trước', reservationId);
    if (reservation.getStudent() !== student) throw new DomainError('FORBIDDEN', 'Đơn đặt trước không thuộc tài khoản của bạn.', 403);
    this.reservationService.cancelReservation(reservationId);
  }

  private requireHub(hubId: string): Hub {
    const hub = this.hubService.getHubById(hubId);
    if (!hub) throw new NotFoundError('Hub', hubId);
    return hub;
  }
}
