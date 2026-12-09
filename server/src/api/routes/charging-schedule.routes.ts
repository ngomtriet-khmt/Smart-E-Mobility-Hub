import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ChargingScheduleController } from '../../controller/charging-schedule.controller';
import { Operator } from '../../domain/entities';
import { UserRole } from '../../domain/enums';
import { ChargingService } from '../../service/charging.service';
import { HubService } from '../../service/hub.service';
import { ReservationService } from '../../service/reservation.service';
import { AdjustScheduleDto } from '../dto/requests';
import { scheduleView, timeSlotView, validationView } from '../dto/views';
import { CurrentUser, Roles } from '../security/decorators';

/** Router của ChargingScheduleController – UC16. */
@Roles(UserRole.OPERATOR)
@Controller('charging')
export class ChargingScheduleRoutes {
  constructor(
    private readonly controller: ChargingScheduleController,
    private readonly chargingService: ChargingService,
    private readonly hubService: HubService,
    private readonly reservationService: ReservationService,
  ) {}

  private context() {
    const hubs = this.hubService.getAllHubs();
    const active = this.controller.getCurrentActiveSchedule();
    return {
      shift: timeSlotView(this.chargingService.getNextShift().shiftWindow),
      totals: {
        chargers: hubs.reduce((s, h) => s + h.getChargingPoints().length, 0),
        freeChargers: hubs.reduce((s, h) => s + h.getFreeChargingPointCount(), 0),
        faulty: hubs.flatMap((h) => h.getChargingPoints().filter((p) => !p.isOperational()).map((p) => `${p.getPointCode()} (${h.getName()})`)),
        pendingRequests: this.reservationService.getPendingChargingRequests().length,
      },
      hubs: hubs.map((h) => ({
        hubId: h.getHubId(),
        name: h.getName(),
        // Số liệu theo từng Hub để giao diện tính lại thẻ thống kê khi lọc theo Hub.
        freeChargers: h.getFreeChargingPointCount(),
        pendingRequests: this.reservationService.getPendingChargingRequests(h.getHubId()).length,
        points: h.getChargingPoints().map((p) => ({ pointId: p.getPointId(), pointCode: p.getPointCode(), operational: p.isOperational() })),
      })),
      activeSchedule: active ? scheduleView(active) : null,
      flags: this.chargingService.getAdjustmentFlags(),
      saveFailureSimulated: this.chargingService.isSaveFailureSimulated(),
    };
  }

  /** UC16 bước 1–4 (Alt 1 khi proposed = null). */
  @Get('schedule')
  schedule(@Query('regenerate') regenerate?: string) {
    const proposed = this.controller.loadProposedSchedule(regenerate === 'true');
    return { proposed: proposed ? scheduleView(proposed) : null, ...this.context() };
  }

  /** UC16 Alt 2: điều chỉnh, kiểm tra và cập nhật. */
  @Post('schedule/adjust')
  @HttpCode(200)
  adjust(@Body() dto: AdjustScheduleDto) {
    const { result, schedule } = this.controller.adjustScheduleTasks(
      dto.adjustments.map((a) => ({ taskId: a.taskId, startTime: new Date(a.start), endTime: new Date(a.end), pointId: a.pointId, priority: a.priority })),
    );
    return { validation: validationView(result), draft: scheduleView(schedule), ...this.context() };
  }

  /** UC16 bước 6–7 (Exception 1, 2). */
  @Post('schedule/verify')
  @HttpCode(200)
  verify() {
    const { outcome, result, schedule } = this.controller.verifyAndRequestApproval();
    return { outcome, validation: validationView(result), proposed: schedule ? scheduleView(schedule) : null, ...this.context() };
  }

  /** UC16 bước 8–10 (Exception 3). */
  @Post('schedule/approve')
  @HttpCode(200)
  approve(@CurrentUser() operator: Operator) {
    const saved = this.controller.approveSchedule(operator);
    const active = this.controller.getCurrentActiveSchedule();
    return { saved, active: active ? scheduleView(active) : null, proposed: this.chargingService.getProposedSchedule() ? scheduleView(this.chargingService.getProposedSchedule()!) : null };
  }
}
