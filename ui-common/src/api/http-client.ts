import type { ApiErrorBody } from '../types/api';

/** Lỗi trả về từ API, giữ mã lỗi nghiệp vụ để giao diện chọn đúng màn hình ngoại lệ. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: Record<string, unknown> | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type TokenProvider = () => string | null;

/**
 * api-client dùng chung cho student-app và operator-portal.
 * Thay cho tham chiếu UI → controller trong class diagram (quy tắc 1 của Development view).
 */
export class HttpClient {
  constructor(
    private baseUrl: string,
    private readonly getToken: TokenProvider,
    private readonly onUnauthorized?: () => void,
  ) {}

  setBaseUrl(url: string): void {
    this.baseUrl = url;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = this.getToken();
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', 'Không kết nối được máy chủ e-SmartHub.');
    }
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const err = (data ?? {}) as Partial<ApiErrorBody>;
      if (res.status === 401 && err.code === 'UNAUTHENTICATED') this.onUnauthorized?.();
      throw new ApiError(res.status, err.code ?? 'HTTP_ERROR', err.message ?? res.statusText, (err.details as Record<string, unknown>) ?? null);
    }
    return data as T;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', path, body ?? {});
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body ?? {});
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>('DELETE', path);
  }
}
