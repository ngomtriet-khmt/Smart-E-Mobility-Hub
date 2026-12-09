import { Injectable } from '@nestjs/common';
import { DomainError, NotFoundError } from '../common/exception/domain.error';
import { Clock } from '../common/util/clock';
import { RentalSession, SharedVehicle, Student, VehicleReservation } from '../domain/entities';
import { SharedVehicleStatus } from '../domain/enums';
import { GeoPoint, SystemConfig } from '../domain/valueobjects';
import { HubService } from '../service/hub.service';
import { RentalService } from '../service/rental.service';
import { ReservationService } from '../service/reservation.service';
import { VehicleService } from '../service/vehicle.service';

export type PickupCase = 'WALK_IN' | 'OWN_RESERVATION' | 'OTHER_RESERVATION_CONFLICT' | 'EXPIRED_RESERVATION_WALK_IN';

export interface PickupCheck {
  vehicle: SharedVehicle;
  pickupCase: PickupCase;
  reservation: VehicleReservation | null;
}

/** UC07: nhận phương tiện bằng mã QR hoặc mã xe. */
@Injectable()
export class PickupController {
  constructor(
    private readonly rentalService: RentalService,
    private readonly vehicleService: VehicleService,
    private readonly reservationService: ReservationService,
    private readonly hubService: HubService,
  ) {}

  /**
   * UC07 bước 4: xác định xe và kiểm tra điều kiện nhận xe.
   * Ném DomainError với mã lỗi tương ứng Exception 1–3 để giao diện hiển thị đúng màn hình S27.
   */
  requestPickup(qrOrCode: string, student: Student, studentLocation: GeoPoint | null): PickupCheck {
    if (this.rentalService.hasOpenRental(student.getUserId())) {
      throw new DomainError('OPEN_RENTAL_EXISTS', 'Bạn đang có một chuyến đi chưa kết thúc. Hãy trả phương tiện hiện tại trước.', 409);
    }
    const vehicle = this.vehicleService.findByCode(qrOrCode);
    if (!vehicle) throw new DomainError('VEHICLE_CODE_NOT_FOUND', `Không tìm thấy xe có mã "${qrOrCode}".`, 404);
    const hub = vehicle.getCurrentHub();

    if (studentLocation && hub) {
      const currentHub = this.hubService.findHubContainingPoint(studentLocation);
      if (currentHub && currentHub !== hub) {
        throw new DomainError('VEHICLE_NOT_AT_CURRENT_HUB', `Xe ${vehicle.getVehicleId()} thuộc ${hub.getName()}, không phải Hub bạn đang đứng.`, 409, {
          vehicleHubId: hub.getHubId(),
          currentHubId: currentHub.getHubId(),
        });
      }
    }

    // Đơn đặt xe còn hiệu lực của chính sinh viên (có thể đã quá hạn nhưng job AUTO-05 chưa chạy).
    let own = this.reservationService.findActiveReservationByStudent(student.getUserId()) as VehicleReservation | null;
    let expiredOwn = false;
    if (own && own.isExpired(Clock.now())) {
      const ownVehicle = own.getVehicle();
      own.expire(); // UC07 Alt 4: AUTO-05
      expiredOwn = ownVehicle === vehicle;
      own = null;
    }

    if (own && own.getVehicle() === vehicle) return { vehicle, pickupCase: 'OWN_RESERVATION', reservation: own };

    this.assertVehicleBookable(vehicle);
    if (own) return { vehicle, pickupCase: 'OTHER_RESERVATION_CONFLICT', reservation: own };
    return { vehicle, pickupCase: expiredOwn ? 'EXPIRED_RESERVATION_WALK_IN' : 'WALK_IN', reservation: null };
  }

  /** UC07 Alt 3: sinh viên chọn hủy đơn cũ để nhận xe vừa quét, hoặc giữ đơn và đi tới xe đã đặt. */
  resolveReservationConflict(reservation: VehicleReservation, cancelOld: boolean): void {
    if (cancelOld) reservation.cancel();
  }

  /** UC07 bước 6–9. Trả về null khi mở khóa thất bại sau khi đã thử lại (Exception 6). */
  confirmPickup(vehicleId: string, student: Student): RentalSession | null {
    const vehicle = this.vehicleService.findById(vehicleId);
    if (!vehicle) throw new NotFoundError('xe', vehicleId);
    const own = this.reservationService.findActiveReservationByStudent(student.getUserId()) as VehicleReservation | null;
    const reservation = own && own.getVehicle() === vehicle ? own : null;
    if (own && !reservation) {
      throw new DomainError('RESERVATION_CONFLICT_UNRESOLVED', 'Bạn đang giữ một xe khác. Hãy hủy đơn đó trước khi nhận xe này.', 409);
    }
    return this.rentalService.executePickup(student, vehicle, reservation);
  }

  /** UC07 Exception 1, 2: gợi ý xe khả dụng khác tại cùng Hub. */
  getAlternativeAvailableVehicles(hubId: string): SharedVehicle[] {
    const hub = this.hubService.getHubById(hubId);
    if (!hub) return [];
    return hub
      .getAvailableVehicles(SystemConfig.MIN_RENTAL_BATTERY_PCT)
      .filter((v) => !this.reservationService.hasValidReservationForVehicle(v.getVehicleId()))
      .sort((a, b) => b.getBatteryLevel() - a.getBatteryLevel())
      .slice(0, 5);
  }

  cancelPickup(): void {
    // UC07 Exception 4: không thay đổi trạng thái xe và đơn đặt trước.
  }

  private assertVehicleBookable(vehicle: SharedVehicle): void {
    const status = vehicle.getStatus();
    const hubId = vehicle.getCurrentHub()?.getHubId() ?? null;
    if (status === SharedVehicleStatus.AVAILABLE && this.reservationService.hasValidReservationForVehicle(vehicle.getVehicleId())) {
      throw new DomainError('VEHICLE_RESERVED_BY_OTHER', `${vehicle.getVehicleId()} đang được giữ theo đơn của người khác.`, 409, { status: 'RESERVED', hubId });
    }
    if (status !== SharedVehicleStatus.AVAILABLE) {
      throw new DomainError('VEHICLE_UNAVAILABLE', `${vehicle.getVehicleId()} đang ở trạng thái ${status}.`, 409, { status, hubId });
    }
    if (vehicle.getBatteryLevel() < SystemConfig.MIN_RENTAL_BATTERY_PCT) {
      throw new DomainError('VEHICLE_LOW_BATTERY', `${vehicle.getVehicleId()} chỉ còn ${Math.round(vehicle.getBatteryLevel())}% pin.`, 409, { status: 'LOW_BATTERY', hubId });
    }
  }
}
