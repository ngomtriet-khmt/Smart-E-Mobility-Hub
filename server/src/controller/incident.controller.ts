import { Injectable } from '@nestjs/common';
import { NotFoundError } from '../common/exception/domain.error';
import { FieldStaff, IncidentReport } from '../domain/entities';
import { IncidentFaultType, PriorityLevel, ResourceType } from '../domain/enums';
import { IncidentService, ProcessOutcome } from '../service/incident.service';
import { NotificationService } from '../service/notification.service';

/** UC14: xử lý sự cố. */
@Injectable()
export class IncidentController {
  constructor(
    private readonly incidentService: IncidentService,
    private readonly notificationService: NotificationService,
  ) {}

  loadOpenIncidents(): IncidentReport[] {
    return this.incidentService.getOpenIncidents();
  }

  loadAllIncidents(): IncidentReport[] {
    return this.incidentService.getAllIncidents();
  }

  getIncidentDetails(incidentId: string): IncidentReport {
    const incident = this.incidentService.getIncidentById(incidentId);
    if (!incident) throw new NotFoundError('sự cố', incidentId);
    return incident;
  }

  createManualIncident(
    hubId: string,
    resourceId: string,
    resourceType: ResourceType,
    faultType: IncidentFaultType,
    description: string,
    reporter: string,
  ): IncidentReport {
    return this.incidentService.createManualIncident(hubId, resourceId, resourceType, faultType, description, reporter);
  }

  retryIoTConnection(incidentId: string): boolean {
    return this.incidentService.retryIoTConnection(incidentId);
  }

  handleIncident(incidentId: string, faultType: IncidentFaultType, priority: PriorityLevel, staffId: string | null, plan = ''): ProcessOutcome {
    const staff = staffId ? this.notificationService.findStaffById(staffId) : null;
    if (staffId && !staff) throw new NotFoundError('nhân viên kỹ thuật', staffId);
    return this.incidentService.processIncident(incidentId, faultType, priority, staff, plan);
  }

  closeIncident(incidentId: string): void {
    this.incidentService.resolveIncident(incidentId);
  }

  getAvailableFieldStaff(): FieldStaff[] {
    return this.notificationService.getAvailableFieldStaff();
  }
}
