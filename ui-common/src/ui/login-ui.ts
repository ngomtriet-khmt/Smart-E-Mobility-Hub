import { ApiError } from '../api/http-client';
import type { UserRole, UserView } from '../types/api';
import type { BaseUI } from './base-ui';

/**
 * LoginUI (UC09) – logic đăng nhập dùng chung cho cổng sinh viên và cổng quản trị.
 * Giao diện cụ thể do từng client vẽ, lớp này chỉ giữ dữ liệu nhập và gọi API.
 */
export class LoginUI {
  private usernameInput = '';
  private passwordInput = '';

  constructor(
    private readonly baseUI: BaseUI,
    private readonly isAdminPortal: boolean,
  ) {}

  enterCredentials(username: string, password: string): void {
    this.usernameInput = username;
    this.passwordInput = password;
  }

  /** Trả về thông báo lỗi đã dịch, hoặc null khi đăng nhập thành công. */
  async submitLogin(): Promise<string | null> {
    const t = this.baseUI.t;
    if (!this.usernameInput.trim() || !this.passwordInput) return t('login.required');
    const portal: UserRole = this.isAdminPortal ? 'OPERATOR' : 'STUDENT';
    try {
      const res = await this.baseUI.api.post<{ token: string; user: UserView }>('/auth/login', {
        username: this.usernameInput.trim(),
        password: this.passwordInput,
        portal,
      });
      this.baseUI.setSession(res.token, res.user);
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'WRONG_PORTAL') {
        return t(this.isAdminPortal ? 'error.WRONG_PORTAL_OPERATOR' : 'error.WRONG_PORTAL_STUDENT');
      }
      return this.baseUI.describeError(err);
    }
  }
}
