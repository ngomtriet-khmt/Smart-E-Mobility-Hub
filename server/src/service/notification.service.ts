import { Inject, Injectable, Logger } from '@nestjs/common';
import { Clock } from '../common/util/clock';
import type { FieldStaff, Hub, IncidentReport, TransferRequest } from '../domain/entities';
import type { IPushChannel, IRepository } from './port';
import { FIELD_STAFF_REPOSITORY, PUSH_CHANNEL } from './tokens';

export interface SentNotification {
  at: Date;
  channel: 'FIELD_STAFF' | 'IOT_VENDOR' | 'STUDENTS';
  recipient: string;
  content: string;
}

/** Quản lý FieldStaff và gửi thông báo – UC14, UC15, UC21. */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger('NotificationService');
  private sentNotifications: SentNotification[] = [];

  constructor(
    @Inject(FIELD_STAFF_REPOSITORY) private readonly fieldStaffDirectory: IRepository<FieldStaff>,
    @Inject(PUSH_CHANNEL) private readonly push: IPushChannel,
  ) {}

  getAvailableFieldStaff(): FieldStaff[] {
    return this.fieldStaffDirectory.findAll().filter((s) => s.isAvailable());
  }

  getAllFieldStaff(): FieldStaff[] {
    return this.fieldStaffDirectory.findAll();
  }

  findStaffById(staffId: string): FieldStaff | null {
    return this.fieldStaffDirectory.findById(staffId);
  }

  sendTransferAssignment(staff: FieldStaff, request: TransferRequest): void {
    const ids = request.getVehicles().map((v) => v.getVehicleId()).join(', ');
    this.record('FIELD_STAFF', staff.getFullName(),
      `Điều chuyển ${request.getRequestId()}: ${request.getSourceHub().getName()} → ${request.getTargetHub().getName()}, xe ${ids}, ưu tiên ${request.getPriority()}.`);
  }

  sendRepairAssignment(staff: FieldStaff, incident: IncidentReport): void {
    this.record('FIELD_STAFF', staff.getFullName(),
      `Sửa chữa ${incident.getIncidentId()}: ${incident.getResourceId()} tại ${incident.getHub()?.getName() ?? '—'}, ưu tiên ${incident.getPriority()}.`);
  }

  notifyIoTVendor(incident: IncidentReport): void {
    this.record('IOT_VENDOR', 'Nhà cung cấp IoT', `Thiết bị ${incident.getResourceId()} mất kết nối (${incident.getIncidentId()}).`);
  }

  /** UC21: khuyến nghị sinh viên sang Hub thay thế, đẩy tới Student App. */
  broadcastHubRedirect(targetHub: Hub, reason: string): void {
    this.record('STUDENTS', 'Tất cả sinh viên', `Khuyến nghị dùng ${targetHub.getName()}: ${reason}`);
    this.push.publish('student:redirect', { hubId: targetHub.getHubId(), hubName: targetHub.getName(), reason, at: Clock.now() }, 'students');
  }

  getSentNotifications(): SentNotification[] {
    return [...this.sentNotifications].reverse();
  }

  clear(): void {
    this.sentNotifications = [];
  }

  private record(channel: SentNotification['channel'], recipient: string, content: string): void {
    const n: SentNotification = { at: Clock.now(), channel, recipient, content };
    this.sentNotifications.push(n);
    this.logger.log(`[${channel}] → ${recipient}: ${content}`);
    this.push.publish('notification:sent', n, 'operators');
  }
}
