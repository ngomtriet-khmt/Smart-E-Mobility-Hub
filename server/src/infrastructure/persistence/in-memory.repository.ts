import type { IRepository } from '../../service/port';

/**
 * Repository trong bộ nhớ (AD-8, mục 1.9): bản MVP nạp seed-data.json khi khởi động.
 * Khi chuyển sang PostgreSQL chỉ thay lớp này, nghiệp vụ không đổi.
 */
export class InMemoryRepository<T> implements IRepository<T> {
  private readonly items = new Map<string, T>();

  constructor(private readonly idOf: (entity: T) => string) {}

  findAll(): T[] {
    return [...this.items.values()];
  }

  findById(id: string): T | null {
    return this.items.get(id) ?? null;
  }

  save(entity: T): T {
    this.items.set(this.idOf(entity), entity);
    return entity;
  }

  delete(id: string): boolean {
    return this.items.delete(id);
  }

  clear(): void {
    this.items.clear();
  }
}
