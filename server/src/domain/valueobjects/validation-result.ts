/** Kết quả kiểm tra hợp lệ – UC03, UC05, UC06, UC16, UC18. */
export class ValidationResult {
  private readonly errors: string[];
  /** Mã lỗi gắn với từng phần tử (ví dụ taskId của lượt sạc) để giao diện tô đỏ đúng dòng. */
  private readonly fieldErrors = new Map<string, string>();

  constructor(
    private valid: boolean,
    errors: string[] = [],
  ) {
    this.errors = [...errors];
  }

  static ok(): ValidationResult {
    return new ValidationResult(true, []);
  }

  isValid(): boolean {
    return this.valid;
  }

  getErrors(): string[] {
    return [...this.errors];
  }

  addError(error: string, field?: string): void {
    this.errors.push(error);
    if (field) this.fieldErrors.set(field, error);
    this.valid = false;
  }

  getFieldErrors(): Record<string, string> {
    return Object.fromEntries(this.fieldErrors);
  }
}
