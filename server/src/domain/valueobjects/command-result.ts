/** Phản hồi lệnh khóa / mở khóa – UC07, UC08. */
export class CommandResult {
  constructor(
    private readonly success: boolean,
    private readonly errorCode: string | null,
    private readonly message: string,
    private readonly executedAt: Date,
  ) {}

  isSuccess(): boolean {
    return this.success;
  }

  getErrorCode(): string | null {
    return this.errorCode;
  }

  getMessage(): string {
    return this.message;
  }

  getExecutedAt(): Date {
    return this.executedAt;
  }
}
