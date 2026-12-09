import { IncidentFaultType, IncidentStatus, PriorityLevel, ResourceType } from '../enums';
import type { FieldStaff } from './field-staff';
import type { Hub } from './hub';

export interface IncidentLogEntry {
  at: Date;
  text: string;
}

/** Báo cáo sự cố – UC08, UC11, UC14, AUTO-07. */
export class IncidentReport {
  private priority: PriorityLevel = PriorityLevel.NORMAL;
  private status: IncidentStatus = IncidentStatus.OPEN;
  private assignedStaff: FieldStaff | null = null;
  private resolvedAt: Date | null = null;
  private resolutionPlan = '';
  private readonly log: IncidentLogEntry[] = [];

  constructor(
    private readonly incidentId: string,
    private readonly hub: Hub | null,
    private readonly resourceId: string,
    private readonly resourceType: ResourceType,
    private faultType: IncidentFaultType,
    private readonly description: string,
    private readonly reportedBy: string,
    private readonly createdAt: Date,
  ) {
    this.addLog(createdAt, `Ghi nhận sự cố từ ${reportedBy}.`);
  }

  getIncidentId(): string {
    return this.incidentId;
  }

  getHub(): Hub | null {
    return this.hub;
  }

  getResourceId(): string {
    return this.resourceId;
  }

  getResourceType(): ResourceType {
    return this.resourceType;
  }

  getFaultType(): IncidentFaultType {
    return this.faultType;
  }

  getPriority(): PriorityLevel {
    return this.priority;
  }

  setInitialPriority(priority: PriorityLevel): void {
    this.priority = priority;
  }

  getDescription(): string {
    return this.description;
  }

  getStatus(): IncidentStatus {
    return this.status;
  }

  getAssignedStaff(): FieldStaff | null {
    return this.assignedStaff;
  }

  getReportedBy(): string {
    return this.reportedBy;
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getResolvedAt(): Date | null {
    return this.resolvedAt;
  }

  getResolutionPlan(): string {
    return this.resolutionPlan;
  }

  getLog(): IncidentLogEntry[] {
    return [...this.log];
  }

  addLog(at: Date, text: string): void {
    this.log.push({ at, text });
  }

  isOpen(): boolean {
    return this.status === IncidentStatus.OPEN;
  }

  classifyAndAssign(faultType: IncidentFaultType, priority: PriorityLevel, staff: FieldStaff | null, plan = ''): void {
    this.faultType = faultType;
    this.priority = priority;
    this.assignedStaff = staff;
    this.resolutionPlan = plan;
    this.status = IncidentStatus.IN_PROGRESS;
  }

  markResolved(resolvedAt: Date): void {
    this.status = IncidentStatus.RESOLVED;
    this.resolvedAt = resolvedAt;
  }
}
