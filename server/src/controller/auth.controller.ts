import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../common/exception/domain.error';
import { Student, User } from '../domain/entities';
import { Language, ThemeMode, UserRole } from '../domain/enums';
import type { IRepository } from '../service/port';
import { USER_REPOSITORY } from '../service/tokens';

/**
 * UC09, UC10: đăng nhập, phân quyền và tùy chọn giao diện.
 * currentUser được giữ theo phiên (token ở api/security), không giữ trong controller dùng chung (quy tắc 7).
 */
@Injectable()
export class AuthController {
  constructor(@Inject(USER_REPOSITORY) private readonly users: IRepository<User>) {}

  /** Đăng nhập bằng tên đăng nhập, email hoặc mã số sinh viên; kiểm tra đúng cổng (vai trò). */
  login(username: string, password: string, expectedRole: UserRole): User {
    const key = username.trim().toLowerCase();
    const user = this.users
      .findAll()
      .find(
        (u) =>
          u.getUsername().toLowerCase() === key ||
          u.getEmail().toLowerCase() === key ||
          (u instanceof Student && u.getStudentCode() === key),
      );
    if (!user || !user.verifyPassword(password)) {
      throw new DomainError('INVALID_CREDENTIALS', 'Tài khoản hoặc mật khẩu không đúng.', 401);
    }
    if (user.getRole() !== expectedRole) {
      throw new DomainError(
        'WRONG_PORTAL',
        expectedRole === UserRole.OPERATOR
          ? 'Tài khoản này không có quyền truy cập trang quản trị.'
          : 'Tài khoản quản trị không dùng được trên ứng dụng sinh viên.',
        403,
      );
    }
    return user;
  }

  logout(): void {
    // Phiên được hủy ở tầng api/security (xóa token).
  }

  getCurrentUser(userId: string): User | null {
    return this.users.findById(userId);
  }

  toggleTheme(user: User, mode: ThemeMode): void {
    user.updatePreferences(mode, user.getLanguage());
  }

  changeLanguage(user: User, language: Language): void {
    user.updatePreferences(user.getThemeMode(), language);
  }
}
