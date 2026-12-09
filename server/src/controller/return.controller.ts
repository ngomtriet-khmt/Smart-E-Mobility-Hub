import { Injectable } from '@nestjs/common';
import { DomainError, NotFoundError } from '../common/exception/domain.error';
import { Clock } from '../common/util/clock';
import { Hub, RentalSession, Student } from '../domain/entities';
import { IncidentFaultType, RentalStatus, ResourceType } from '../domain/enums';
import { GeoPoint, TelemetryRecord } from '../domain/valueobjects';
import { HubRecommendation } from '../service/dto/hub-recommendation';
import { HubService } from '../service/hub.service';
import { IncidentService } from '../service/incident.service';
import { RentalService, ReturnOutcome } from '../service/rental.service';

export interface ReturnCheck {
  rental: RentalSession;
  hub: Hub;
  telemetry: TelemetryRecord;
  distanceKm: number;
}

/** UC08: trả phương tiện. */
@Injectable()
export class ReturnController {
  constructor(
    private readonly rentalService: RentalService,
    private readonly hubService: HubService,
    private readonly incidentService: IncidentService,
  ) {}

  /**
   * UC08 bước 3–6: lấy dữ liệu IoT, xác định Hub chứa xe và kiểm tra còn chỗ đỗ.
   * Exception 1 (IoT không phản hồi), 2 (ngoài phạm vi Hub), 3 (Hub đầy) được ném dưới dạng DomainError.
   */
  requestReturn(student: Student, rentalId: string): ReturnCheck {
    const rental = this.requireOwnRental(student, rentalId);
    // Phiên khác của cùng tài khoản có thể đã trả xe: báo ngay thay vì đi tiếp tới bước xác nhận.
    if (rental.getStatus() !== RentalStatus.ONGOING) throw new DomainError('RENTAL_ALREADY_ENDED', 'Chuyến đi này đã kết thúc (có thể đã được trả từ một thiết bị khác).', 409);
    const vehicle = rental.getVehicle();
    const telemetry = this.rentalService.requestReturnTelemetry(vehicle.getVehicleId());
    if (!telemetry) {
      this.incidentService.recordAutomaticIncident(
        rental.getPickupHub(),
        vehicle.getVehicleId(),
        ResourceType.SHARED_VEHICLE,
        IncidentFaultType.IOT_CONNECTION_LOSS,
        `Không nhận được dữ liệu vị trí/pin của ${vehicle.getVehicleId()} khi trả xe (đã gửi lại 1 lần).`,
      );
      throw new DomainError('IOT_NO_RESPONSE', 'Không nhận được phản hồi từ thiết bị trên xe. Đã gửi báo cáo sự cố cho Đơn vị vận hành.', 503);
    }
    const hub = this.hubService.findHubContainingPoint(telemetry.getLocation());
    if (!hub) {
      throw new DomainError('OUTSIDE_HUB', 'Xe chưa ở trong phạm vi Hub nào.', 409, {
        alternatives: this.suggestAlternativeReturnHubs(telemetry.getLocation()).map((r) => ({ hubId: r.getHub().getHubId(), distanceMeters: r.getDistanceMeters() })),
      });
    }
    if (!hub.hasFreeParkingSlot()) {
      throw new DomainError('HUB_FULL', `${hub.getName()} đã hết chỗ đỗ.`, 409, {
        hubId: hub.getHubId(),
        alternatives: this.hubService
          .suggestAlternativesAround(hub, ResourceType.PARKING_SLOT)
          .map((r) => ({ hubId: r.getHub().getHubId(), distanceMeters: r.getDistanceMeters() })),
      });
    }
    return { rental, hub, telemetry, distanceKm: this.rentalService.estimateDistanceKm(rental, Clock.now()) };
  }

  /** AUTO-04: các Hub gần nhất còn chỗ đỗ quanh vị trí xe. */
  suggestAlternativeReturnHubs(location: GeoPoint): HubRecommendation[] {
    return this.hubService
      .getAllHubs()
      .filter((h) => h.hasFreeParkingSlot() && h.isOnline())
      .map((h) => new HubRecommendation(h, Math.round(h.getCoordinates().distanceMetersTo(location)), h.getFreeParkingSlotCount(), 'Còn chỗ đỗ', true))
      .sort((a, b) => a.getDistanceMeters() - b.getDistanceMeters())
      .slice(0, 3);
  }

  reportDamage(vehicleId: string, description: string): void {
    if (!description || description.trim().length < 5) {
      throw new DomainError('VALIDATION_FAILED', 'Vui lòng mô tả tình trạng hư hỏng (ít nhất 5 ký tự).', 422);
    }
    void vehicleId;
  }

  /** UC08 bước 7–12. */
  confirmReturn(student: Student, rentalId: string, returnHubId: string, isDamaged: boolean, damageDesc: string | null): ReturnOutcome {
    const rental = this.requireOwnRental(student, rentalId);
    const hub = this.hubService.getHubById(returnHubId);
    if (!hub) throw new NotFoundError('Hub', returnHubId);
    if (isDamaged) this.reportDamage(rental.getVehicle().getVehicleId(), damageDesc ?? '');
    return this.rentalService.executeReturn(rental, hub, isDamaged, damageDesc);
  }

  cancelReturn(): void {
    // UC08 Exception 4: quay lại màn hình chuyến đi, chuyến tiếp tục tính giờ.
  }

  private requireOwnRental(student: Student, rentalId: string): RentalSession {
    const rental = this.rentalService.getRentalById(rentalId);
    if (!rental || rental.getStudent() !== student) throw new NotFoundError('chuyến đi', rentalId);
    return rental;
  }
}
