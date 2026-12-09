/** Port lưu trữ (AD-8): service khai báo, infrastructure.persistence hiện thực. */
export interface IRepository<T> {
  findAll(): T[];
  findById(id: string): T | null;
  save(entity: T): T;
  delete(id: string): boolean;
  /** Xóa toàn bộ dữ liệu (dùng khi nạp lại seed-data). */
  clear(): void;
}
