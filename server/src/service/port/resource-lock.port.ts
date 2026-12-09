/**
 * Port khóa tài nguyên có thời hạn (AD-4). Bản phân tán dùng Redis SET NX PX,
 * bản MVP dùng khóa trong bộ nhớ của tiến trình.
 */
export interface IResourceLock {
  tryAcquire(resourceKey: string, ttlMs: number): boolean;
  release(resourceKey: string): void;
}
