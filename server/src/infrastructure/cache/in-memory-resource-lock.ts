import type { IResourceLock } from '../../service/port';

/**
 * Khóa có thời hạn trong bộ nhớ – thay cho Redis SET NX PX ở bản MVP một tiến trình.
 * Node.js chạy một luồng nên thao tác "kiểm tra rồi giữ" bên trong khóa không bị xen ngang.
 */
export class InMemoryResourceLock implements IResourceLock {
  private readonly locks = new Map<string, number>();

  tryAcquire(resourceKey: string, ttlMs: number): boolean {
    const now = Date.now();
    const expiresAt = this.locks.get(resourceKey);
    if (expiresAt !== undefined && expiresAt > now) return false;
    this.locks.set(resourceKey, now + ttlMs);
    return true;
  }

  release(resourceKey: string): void {
    this.locks.delete(resourceKey);
  }
}
