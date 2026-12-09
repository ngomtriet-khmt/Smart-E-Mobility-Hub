import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { UserRole } from '../../domain/enums';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

/** Route không cần đăng nhập. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Giới hạn route theo vai trò (Sinh viên / Đơn vị vận hành). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES, roles);

/** Lấy User đã xác thực từ request (gắn bởi AuthGuard). */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);

export function bearerToken(header: string | undefined): string | undefined {
  return header?.startsWith('Bearer ') ? header.slice(7) : undefined;
}
