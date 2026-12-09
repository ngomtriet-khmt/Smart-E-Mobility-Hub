import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { IncidentController } from '../../controller/incident.controller';
import { User } from '../../domain/entities';
import { UserRole } from '../../domain/enums';
import { ReservationService } from '../../service/reservation.service';
import { VehicleService } from '../../service/vehicle.service';
import { CreateIncidentDto, HandleIncidentDto } from '../dto/requests';
import { hubBrief, incidentResourceStatus, incidentView, reservationView, staffView } from '../dto/views';
import { CurrentUser, Roles } from '../security/decorators';

/** Router của IncidentController – UC14. */
@Roles(UserRole.OPERATOR)
@Controller('incidents')
export class IncidentRoutes {
  constructor(
    private readonly incidents: IncidentController,
    private readonly vehicleService: VehicleService,
    private readonly reservationService: ReservationService,
  ) {}

  private view(id: string) {
    const i = this.incidents.getIncidentDetails(id);
    return incidentView(i, incidentResourceStatus(i, (vid) => this.vehicleService.findById(vid)));
  }

  @Get()
  list() {
    return this.incidents.loadAllIncidents().map((i) => incidentView(i, incidentResourceStatus(i, (vid) => this.vehicleService.findById(vid))));
  }

  @Get('field-staff')
  staff() {
    return this.incidents.getAvailableFieldStaff().map(staffView);
  }

  @Get(':incidentId')
  detail(@Param('incidentId') id: string) {
    const i = this.incidents.getIncidentDetails(id);
    // UC14 Alt 3: đăng ký sạc của sinh viên tại Hub có cổng lỗi
    const affectedRequests =
      i.getResourceType() === 'CHARGING_POINT' && i.getHub()
        ? this.reservationService.getPendingChargingRequests(i.getHub()!.getHubId()).map(reservationView)
        : [];
    return { ...this.view(id), affectedRequests };
  }

  @Post()
  @HttpCode(201)
  create(@CurrentUser() user: User, @Body() dto: CreateIncidentDto) {
    const i = this.incidents.createManualIncident(dto.hubId, dto.resourceId, dto.resourceType, dto.faultType, dto.description, `Thủ công · ${user.getFullName()}`);
    return this.view(i.getIncidentId());
  }

  @Post(':incidentId/retry-iot')
  @HttpCode(200)
  retry(@Param('incidentId') id: string) {
    const ok = this.incidents.retryIoTConnection(id);
    return { restored: ok, incident: this.view(id) };
  }

  @Post(':incidentId/handle')
  @HttpCode(200)
  handle(@Param('incidentId') id: string, @Body() dto: HandleIncidentDto) {
    const outcome = this.incidents.handleIncident(id, dto.faultType, dto.priority, dto.staffId ?? null, dto.plan ?? '');
    const incident = this.incidents.getIncidentDetails(id);
    return {
      outcome: { ...outcome, alternativeHubs: outcome.alternativeHubIds },
      incident: this.view(id),
      hub: hubBrief(incident.getHub()),
    };
  }

  @Post(':incidentId/close')
  @HttpCode(200)
  close(@Param('incidentId') id: string) {
    this.incidents.closeIncident(id);
    return this.view(id);
  }
}
