import { ArgumentsHost, BadRequestException, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { DomainError } from '../../common/exception/domain.error';

/** Chuyển DomainError và lỗi kiểm tra DTO thành JSON thống nhất { code, message, details }. */
@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse();
    if (exception instanceof DomainError) {
      res.status(exception.httpStatus).json({ code: exception.code, message: exception.message, details: exception.details ?? null });
      return;
    }
    if (exception instanceof BadRequestException) {
      const body = exception.getResponse() as { message?: string | string[] };
      const errors = Array.isArray(body.message) ? body.message : [body.message ?? 'Dữ liệu không hợp lệ'];
      res.status(400).json({ code: 'BAD_REQUEST', message: errors.join('; '), details: { errors } });
      return;
    }
    if (exception instanceof HttpException) {
      res.status(exception.getStatus()).json({ code: 'HTTP_ERROR', message: exception.message, details: null });
      return;
    }
    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    res.status(500).json({ code: 'INTERNAL_ERROR', message: (exception as Error)?.message ?? 'Lỗi hệ thống', details: null });
  }
}
