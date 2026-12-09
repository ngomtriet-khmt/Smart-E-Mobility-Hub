import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainError } from '../../common/exception/domain.error';
import { AuthController } from '../../controller/auth.controller';
import { UserRole } from '../../domain/enums';
import { bearerToken, IS_PUBLIC, ROLES } from './decorators';
import { TokenStore } from './token.store';

/** Bộ lọc bảo mật: xác thực token và phân quyền theo vai trò (UC09). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenStore,
    private readonly authController: AuthController,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = context.switchToHttp().getRequest();
    const session = this.tokens.resolve(bearerToken(req.headers.authorization));
    const user = session ? this.authController.getCurrentUser(session.userId) : null;
    if (!session || !user) throw new DomainError('UNAUTHENTICATED', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', 401);

    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES, targets);
    if (roles?.length && !roles.includes(user.getRole())) {
      throw new DomainError('FORBIDDEN', 'Tài khoản không có quyền thực hiện chức năng này.', 403);
    }
    req.user = user;
    req.token = bearerToken(req.headers.authorization);
    return true;
  }
}
