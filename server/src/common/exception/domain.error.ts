/**
 * Lỗi nghiệp vụ dùng chung cho mọi tầng.
 * code là mã ổn định để client dịch sang thông báo theo ngôn ngữ (vi/en).
 */
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly httpStatus: number = 409,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export class NotFoundError extends DomainError {
  constructor(entity: string, id: string) {
    super('NOT_FOUND', `Không tìm thấy ${entity} "${id}".`, 404, { entity, id });
  }
}

export class ValidationFailedError extends DomainError {
  constructor(errors: string[], details?: Record<string, unknown>) {
    super('VALIDATION_FAILED', errors.join(' '), 422, { errors, ...details });
  }
}

export class InvalidStateTransitionError extends DomainError {
  constructor(entity: string, from: string, action: string) {
    super('INVALID_STATE', `${entity} đang ở trạng thái ${from}, không thể ${action}.`, 409, { from, action });
  }
}
