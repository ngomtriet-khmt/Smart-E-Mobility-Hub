import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { APP_CONFIG, AppConfig } from '../../common/config/app-config';
import { UserRole } from '../../domain/enums';

interface Session {
  userId: string;
  role: UserRole;
  expiresAt: number;
}

/** Lưu phiên đăng nhập (bản phân tán dùng JWT, bản MVP dùng token ngẫu nhiên trong bộ nhớ). */
@Injectable()
export class TokenStore {
  private readonly sessions = new Map<string, Session>();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  issue(userId: string, role: UserRole): string {
    const token = randomBytes(24).toString('hex');
    this.sessions.set(token, { userId, role, expiresAt: Date.now() + this.config.tokenTtlMinutes * 60_000 });
    return token;
  }

  resolve(token: string | undefined): Session | null {
    if (!token) return null;
    const s = this.sessions.get(token);
    if (!s) return null;
    if (s.expiresAt < Date.now()) {
      this.sessions.delete(token);
      return null;
    }
    return s;
  }

  revoke(token: string | undefined): void {
    if (token) this.sessions.delete(token);
  }

  clear(): void {
    this.sessions.clear();
  }
}
