import { UserRole } from '../enums';
import { User } from './user';

/** Đơn vị vận hành – UC11–UC21. */
export class Operator extends User {
  constructor(
    userId: string,
    username: string,
    passwordHash: string,
    fullName: string,
    email: string,
    private readonly operatorCode: string,
    private readonly shiftSchedule: string,
    private readonly assignedZone: string,
  ) {
    super(userId, username, passwordHash, fullName, email, UserRole.OPERATOR);
  }

  getOperatorCode(): string {
    return this.operatorCode;
  }

  getShiftSchedule(): string {
    return this.shiftSchedule;
  }

  getAssignedZone(): string {
    return this.assignedZone;
  }

  canApproveSchedules(): boolean {
    return this.isAccountActive();
  }

  canApplyWhatIfPlans(): boolean {
    return this.isAccountActive();
  }

  getDashboardRoute(): string {
    return '/operator/overview';
  }
}
