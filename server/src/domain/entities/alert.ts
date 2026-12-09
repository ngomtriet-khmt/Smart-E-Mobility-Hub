import { AlertStatus, AlertType } from '../enums';
import type { Hub } from './hub';

/** Cảnh báo vận hành – UC11, UC13, UC15, AUTO-03. */
export class Alert {
  private status: AlertStatus = AlertStatus.OPEN;
  private resolvedAt: Date | null = null;

  constructor(
    private readonly alertId: string,
    private readonly hub: Hub,
    private readonly type: AlertType,
    private message: string,
    private readonly createdAt: Date,
  ) {}

  getAlertId(): string {
    return this.alertId;
  }

  getHub(): Hub {
    return this.hub;
  }

  getType(): AlertType {
    return this.type;
  }

  getMessage(): string {
    return this.message;
  }

  updateMessage(message: string): void {
    this.message = message;
  }

  getStatus(): AlertStatus {
    return this.status;
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getResolvedAt(): Date | null {
    return this.resolvedAt;
  }

  isClosed(): boolean {
    return this.status === AlertStatus.CLOSED;
  }

  acknowledge(): void {
    if (this.status === AlertStatus.OPEN) this.status = AlertStatus.ACKNOWLEDGED;
  }

  markInProgress(): void {
    if (this.status !== AlertStatus.CLOSED) this.status = AlertStatus.IN_PROGRESS;
  }

  /** Điều phối thất bại hoặc chưa giải quyết hết: cảnh báo trở lại trạng thái đã xác nhận. */
  reopen(): void {
    if (this.status === AlertStatus.IN_PROGRESS) this.status = AlertStatus.ACKNOWLEDGED;
  }

  close(resolvedAt: Date): void {
    this.status = AlertStatus.CLOSED;
    this.resolvedAt = resolvedAt;
  }
}
