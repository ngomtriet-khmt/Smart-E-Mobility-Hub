import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Clock } from '../../common/util/clock';
import { toDateKey } from '../../common/util/time.util';
import { ReservationController } from '../../controller/reservation.controller';
import { Student } from '../../domain/entities';
import { ResourceType, UserRole } from '../../domain/enums';
import { TimeSlot } from '../../domain/valueobjects';
import { ReservationService } from '../../service/reservation.service';
import { ChargingRequestDto, ChargingValidateDto, ParkingReservationDto, VehicleReservationDto } from '../dto/requests';
import { allocationView, privateVehicleView, reservationView, timeSlotView, validationView } from '../dto/views';
import { CurrentUser, Roles } from '../security/decorators';

/** Router của ReservationController – UC03–UC06. */
@Roles(UserRole.STUDENT)
@Controller('reservations')
export class ReservationRoutes {
  constructor(
    private readonly reservation: ReservationController,
    private readonly reservationService: ReservationService,
  ) {}

  @Get('mine')
  mine(@CurrentUser() student: Student) {
    return this.reservationService.findReservationsByStudent(student.getUserId()).map(reservationView);
  }

  @Get('private-vehicles')
  privateVehicles(@CurrentUser() student: Student) {
    return student.getPrivateVehicles().map(privateVehicleView);
  }

  /** UC03 bước 1–2: kiểm tra điều kiện trước khi vào luồng đặt. */
  @Post('start')
  @HttpCode(200)
  start(@CurrentUser() student: Student, @Body() body: { type: ResourceType }) {
    this.reservation.startReservation(body.type, student.getUserId());
    return { ok: true };
  }

  @Post('vehicle')
  @HttpCode(200)
  vehicle(@CurrentUser() student: Student, @Body() dto: VehicleReservationDto) {
    return allocationView(this.reservation.submitVehicleReservation(student, dto.hubId, dto.vehicleId));
  }

  @Post('parking/validate')
  @HttpCode(200)
  validateParking(@Body() dto: ParkingReservationDto) {
    return validationView(this.reservation.validateParkingRequest(dto.hubId, new Date(dto.arrivalTime)));
  }

  @Post('parking')
  @HttpCode(200)
  parking(@CurrentUser() student: Student, @Body() dto: ParkingReservationDto) {
    return allocationView(this.reservation.submitParkingReservation(student, dto.hubId, dto.privateVehicleId ?? null, new Date(dto.arrivalTime)));
  }

  @Get('charging/slots')
  slots(@Query('hubId') hubId: string, @Query('date') date?: string) {
    const day = date ?? toDateKey(Clock.now());
    return { date: day, slots: this.reservation.loadAvailableTimeSlots(hubId, day).map((s) => ({ ...timeSlotView(s.slot), freePoints: s.freePoints })) };
  }

  @Post('charging/validate')
  @HttpCode(200)
  validateCharging(@Body() dto: ChargingValidateDto) {
    return validationView(this.reservation.validateChargingRequest(dto.hubId, dto.date, new TimeSlot(new Date(dto.slotStart), new Date(dto.slotEnd))));
  }

  @Post('charging')
  @HttpCode(200)
  charging(@CurrentUser() student: Student, @Body() dto: ChargingRequestDto) {
    const slot = new TimeSlot(new Date(dto.slotStart), new Date(dto.slotEnd));
    return allocationView(this.reservation.submitChargingRegistration(student, dto.hubId, dto.privateVehicleId, dto.date, slot));
  }

  @Delete(':reservationId')
  @HttpCode(200)
  cancel(@CurrentUser() student: Student, @Param('reservationId') id: string) {
    this.reservation.cancelReservation(student, id);
    return reservationView(this.reservationService.findById(id)!);
  }
}
