import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { DomainError } from '../../common/exception/domain.error';
import { Clock } from '../../common/util/clock';
import { PickupController } from '../../controller/pickup.controller';
import { ReturnController } from '../../controller/return.controller';
import { Student, VehicleReservation } from '../../domain/entities';
import { UserRole } from '../../domain/enums';
import { GeoPoint } from '../../domain/valueobjects';
import { RentalService } from '../../service/rental.service';
import { ReservationService } from '../../service/reservation.service';
import { VehicleService } from '../../service/vehicle.service';
import { ConfirmPickupDto, ConfirmReturnDto, ResolveConflictDto, ScanDto } from '../dto/requests';
import { hubView, rentalView, reservationView, tripSummaryView, vehicleView } from '../dto/views';
import { CurrentUser, Roles } from '../security/decorators';

/** Router của PickupController (UC07) và ReturnController (UC08). */
@Roles(UserRole.STUDENT)
@Controller()
export class RentalRoutes {
  constructor(
    private readonly pickup: PickupController,
    private readonly returnController: ReturnController,
    private readonly rentalService: RentalService,
    private readonly reservationService: ReservationService,
    private readonly vehicleService: VehicleService,
  ) {}

  // ---------------- UC07 ----------------
  @Post('pickup/scan')
  @HttpCode(200)
  scan(@CurrentUser() student: Student, @Body() dto: ScanDto) {
    const location = dto.location ? new GeoPoint(dto.location.latitude, dto.location.longitude) : null;
    const check = this.pickup.requestPickup(dto.code, student, location);
    return {
      pickupCase: check.pickupCase,
      vehicle: vehicleView(check.vehicle),
      reservation: check.reservation ? reservationView(check.reservation) : null,
    };
  }

  @Post('pickup/resolve-conflict')
  @HttpCode(200)
  resolve(@CurrentUser() student: Student, @Body() dto: ResolveConflictDto) {
    const r = this.reservationService.findById(dto.reservationId);
    if (!(r instanceof VehicleReservation) || r.getStudent() !== student) throw new DomainError('NOT_FOUND', 'Không tìm thấy đơn đặt xe.', 404);
    this.pickup.resolveReservationConflict(r, dto.cancelOld);
    return { reservation: reservationView(r), reservedVehicle: vehicleView(r.getVehicle()) };
  }

  @Post('pickup/confirm')
  @HttpCode(200)
  confirm(@CurrentUser() student: Student, @Body() dto: ConfirmPickupDto) {
    const session = this.pickup.confirmPickup(dto.vehicleId, student);
    const attempts = this.rentalService.getLastUnlockAttempts(dto.vehicleId);
    if (!session) {
      const vehicle = this.returnHubOf(dto.vehicleId);
      throw new DomainError('UNLOCK_FAILED', 'Mở khóa thất bại sau khi đã thử lại. Xe được chuyển sang Cần kiểm tra và đã báo sự cố.', 409, {
        attempts,
        hubId: vehicle,
        alternatives: vehicle ? this.pickup.getAlternativeAvailableVehicles(vehicle).map(vehicleView) : [],
      });
    }
    const hub = session.getPickupHub();
    return { rental: rentalView(session), unlockAttempts: attempts, hubAfter: hubView(hub) };
  }

  @Get('pickup/alternatives')
  alternatives(@Query('hubId') hubId: string) {
    return this.pickup.getAlternativeAvailableVehicles(hubId).map(vehicleView);
  }

  // ---------------- chuyến đi ----------------
  @Get('rentals/current')
  current(@CurrentUser() student: Student) {
    const r = this.rentalService.getOpenRentalByStudent(student.getUserId());
    return r ? rentalView(r, this.rentalService.estimateDistanceKm(r, Clock.now())) : null;
  }

  @Get('rentals/history')
  history(@CurrentUser() student: Student) {
    return this.rentalService.getStudentTripHistory(student.getUserId()).map((r) => rentalView(r));
  }

  // ---------------- UC08 ----------------
  @Post('rentals/:rentalId/return-check')
  @HttpCode(200)
  returnCheck(@CurrentUser() student: Student, @Param('rentalId') rentalId: string) {
    const check = this.returnController.requestReturn(student, rentalId);
    return {
      rental: rentalView(check.rental, check.distanceKm),
      hub: hubView(check.hub),
      batteryLevel: Math.round(check.telemetry.getBatteryLevel()),
      lockAttempts: this.rentalService.getLockAttemptCount(rentalId),
    };
  }

  @Post('rentals/:rentalId/return')
  @HttpCode(200)
  confirmReturn(@CurrentUser() student: Student, @Param('rentalId') rentalId: string, @Body() dto: ConfirmReturnDto) {
    const outcome = this.returnController.confirmReturn(student, rentalId, dto.returnHubId, dto.isDamaged, dto.damageDescription ?? null);
    const rental = this.rentalService.getRentalById(rentalId)!;
    return {
      summary: tripSummaryView(outcome.summary),
      rental: rentalView(rental),
      lockFailed: outcome.lockFailed,
      finalStatus: outcome.finalStatus,
      queuedForCharging: outcome.queuedForCharging,
      hubAfter: hubView(rental.getReturnHub()!),
    };
  }

  private returnHubOf(vehicleId: string): string | null {
    return this.vehicleService.findById(vehicleId)?.getCurrentHub()?.getHubId() ?? null;
  }
}
