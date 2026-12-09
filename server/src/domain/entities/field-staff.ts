/** Nhân viên kỹ thuật hiện trường – không phải actor (UC14, UC15). */
export class FieldStaff {
  private available = true;

  constructor(
    private readonly staffId: string,
    private readonly fullName: string,
    private readonly phone: string,
    private readonly currentZone: string,
  ) {}

  getStaffId(): string {
    return this.staffId;
  }

  getFullName(): string {
    return this.fullName;
  }

  getPhone(): string {
    return this.phone;
  }

  getCurrentZone(): string {
    return this.currentZone;
  }

  isAvailable(): boolean {
    return this.available;
  }

  setAvailable(available: boolean): void {
    this.available = available;
  }
}
