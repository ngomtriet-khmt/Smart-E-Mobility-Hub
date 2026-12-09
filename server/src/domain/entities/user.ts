import { scryptSync, timingSafeEqual } from 'crypto';
import { Language, ThemeMode, UserRole } from '../enums';

/** Actor cha "Người dùng" – UC09, UC10. */
export abstract class User {
  private themeMode: ThemeMode = ThemeMode.LIGHT;
  private language: Language = Language.VI;
  private isActive = true;

  constructor(
    private readonly userId: string,
    private readonly username: string,
    private readonly passwordHash: string,
    private readonly fullName: string,
    private readonly email: string,
    protected role: UserRole,
  ) {}

  /** Băm mật khẩu bằng scrypt, dạng "salt:hash". */
  static hashPassword(raw: string, salt = 'ehub'): string {
    return `${salt}:${scryptSync(raw, salt, 32).toString('hex')}`;
  }

  verifyPassword(rawPassword: string): boolean {
    const [salt, hash] = this.passwordHash.split(':');
    const candidate = scryptSync(rawPassword, salt, 32);
    const expected = Buffer.from(hash, 'hex');
    return this.isActive && expected.length === candidate.length && timingSafeEqual(expected, candidate);
  }

  updatePreferences(theme: ThemeMode, language: Language): void {
    this.themeMode = theme;
    this.language = language;
  }

  getUserId(): string {
    return this.userId;
  }

  getUsername(): string {
    return this.username;
  }

  getEmail(): string {
    return this.email;
  }

  getFullName(): string {
    return this.fullName;
  }

  getRole(): UserRole {
    return this.role;
  }

  getThemeMode(): ThemeMode {
    return this.themeMode;
  }

  getLanguage(): Language {
    return this.language;
  }

  isAccountActive(): boolean {
    return this.isActive;
  }

  abstract getDashboardRoute(): string;
}
