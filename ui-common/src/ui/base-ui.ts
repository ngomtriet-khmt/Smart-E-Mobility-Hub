import { HttpClient, ApiError } from '../api/http-client';
import { createTranslator, TranslateFn } from '../i18n';
import { paletteOf, Palette } from '../theme/tokens';
import type { Language, ThemeMode, UserView } from '../types/api';

export interface UiMessage {
  id: number;
  kind: 'info' | 'success' | 'error';
  text: string;
}

export interface BaseUIState {
  currentUser: UserView | null;
  token: string | null;
  themeMode: ThemeMode;
  language: Language;
  messages: UiMessage[];
}

export interface PersistenceAdapter {
  load(): Partial<Pick<BaseUIState, 'token' | 'themeMode' | 'language'>> | null;
  save(state: Pick<BaseUIState, 'token' | 'themeMode' | 'language'>): void;
}

/**
 * BaseUI (lớp cha giao diện – UC10 sáng/tối và đa ngôn ngữ, Phụ lục A.6).
 * Viết bằng TypeScript thuần, không phụ thuộc React DOM hay React Native, để dùng chung cho hai client.
 * Mỗi client bọc lớp này bằng useSyncExternalStore và tự vẽ giao diện (render).
 */
export class BaseUI {
  private state: BaseUIState;
  private listeners = new Set<() => void>();
  private messageSeq = 0;
  readonly api: HttpClient;

  constructor(
    apiBaseUrl: string,
    private readonly persistence?: PersistenceAdapter,
  ) {
    const saved = persistence?.load() ?? {};
    this.state = {
      currentUser: null,
      token: saved.token ?? null,
      themeMode: saved.themeMode ?? 'LIGHT',
      language: saved.language ?? 'VI',
      messages: [],
    };
    this.api = new HttpClient(apiBaseUrl, () => this.state.token, () => this.signOutLocally());
  }

  // ---- store ----
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): BaseUIState => this.state;

  private setState(patch: Partial<BaseUIState>): void {
    this.state = { ...this.state, ...patch };
    this.persistence?.save({ token: this.state.token, themeMode: this.state.themeMode, language: this.state.language });
    this.listeners.forEach((l) => l());
  }

  get palette(): Palette {
    return paletteOf(this.state.themeMode);
  }

  get t(): TranslateFn {
    return createTranslator(this.state.language);
  }

  /** Nạp lại trạng thái đã lưu khi bộ nhớ của nền tảng là bất đồng bộ (AsyncStorage trên React Native). */
  hydrate(saved: Partial<Pick<BaseUIState, 'token' | 'themeMode' | 'language'>> | null): void {
    if (!saved) return;
    this.state = {
      ...this.state,
      token: saved.token ?? this.state.token,
      themeMode: saved.themeMode ?? this.state.themeMode,
      language: saved.language ?? this.state.language,
    };
    this.listeners.forEach((l) => l());
  }

  // ---- phiên ----
  setSession(token: string, user: UserView): void {
    this.setState({ token, currentUser: user, themeMode: user.themeMode, language: user.language });
  }

  async restoreSession(): Promise<UserView | null> {
    if (!this.state.token) return null;
    try {
      const user = await this.api.get<UserView>('/auth/me');
      this.setState({ currentUser: user });
      return user;
    } catch {
      this.signOutLocally();
      return null;
    }
  }

  async refreshUser(): Promise<void> {
    if (!this.state.token) return;
    const user = await this.api.get<UserView>('/auth/me');
    this.setState({ currentUser: user });
  }

  async logout(): Promise<void> {
    try {
      await this.api.post('/auth/logout');
    } catch {
      /* phiên có thể đã hết hạn */
    }
    this.signOutLocally();
  }

  signOutLocally(): void {
    this.setState({ token: null, currentUser: null });
  }

  // ---- UC10 ----
  switchTheme(mode: ThemeMode): void {
    this.setState({ themeMode: mode });
    if (this.state.token) void this.api.patch('/auth/preferences', { themeMode: mode }).catch(() => undefined);
  }

  changeLanguage(language: Language): void {
    this.setState({ language });
    if (this.state.token) void this.api.patch('/auth/preferences', { language }).catch(() => undefined);
  }

  // ---- thông báo ----
  showMessage(text: string, kind: UiMessage['kind'] = 'info'): void {
    const msg = { id: ++this.messageSeq, kind, text };
    this.setState({ messages: [...this.state.messages, msg] });
    setTimeout(() => this.dismiss(msg.id), 4500);
  }

  showError(error: unknown): void {
    this.showMessage(this.describeError(error), 'error');
  }

  dismiss(id: number): void {
    this.setState({ messages: this.state.messages.filter((m) => m.id !== id) });
  }

  /** Thông báo lỗi theo mã (có bản dịch) hoặc theo nội dung server gửi về. */
  describeError(error: unknown): string {
    if (error instanceof ApiError) {
      const key = `error.${error.code}`;
      const translated = this.t(key);
      return translated !== key ? translated : error.message;
    }
    return error instanceof Error ? error.message : String(error);
  }
}
