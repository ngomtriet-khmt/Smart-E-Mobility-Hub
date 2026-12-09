import { CallHandler, ExecutionContext, Inject, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { UserRole } from '../../domain/enums';
import type { User } from '../../domain/entities';
import type { IPushChannel } from '../../service/port';
import { PUSH_CHANNEL } from '../../service/tokens';

/**
 * Sau mỗi thao tác ghi thành công của sinh viên (đặt, hủy, nhận, trả…), báo cho mọi phiên của
 * cùng tài khoản qua phòng user:<id> để các màn hình đang mở tải lại dữ liệu, tránh hiển thị cũ
 * khi một tài khoản mở trên nhiều thiết bị hoặc nhiều tab.
 */
@Injectable()
export class SelfChangeInterceptor implements NestInterceptor {
  constructor(@Inject(PUSH_CHANNEL) private readonly push: IPushChannel) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<{ method: string; url: string; user?: User }>();
    const user = req.user;
    const writes = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
    if (!writes || !user || user.getRole() !== UserRole.STUDENT || req.url.includes('/validate')) return next.handle();
    return next.handle().pipe(
      tap(() => this.push.publish('self:changed', { path: req.url, at: new Date() }, { userId: user.getUserId() })),
    );
  }
}
