import { randomUUID } from 'crypto';

const counters = new Map<string, number>();

/** Sinh mã có tiền tố và số thứ tự, ví dụ SC-0143, DP-20261120-001. */
export function nextSequence(prefix: string, start = 1): number {
  const value = (counters.get(prefix) ?? start - 1) + 1;
  counters.set(prefix, value);
  return value;
}

export function seedSequence(prefix: string, lastValue: number): void {
  counters.set(prefix, Math.max(counters.get(prefix) ?? 0, lastValue));
}

export function codeId(prefix: string, width = 4): string {
  return `${prefix}-${String(nextSequence(prefix)).padStart(width, '0')}`;
}

export function datedCodeId(prefix: string, date = new Date(), width = 3): string {
  const ymd = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const key = `${prefix}-${ymd}`;
  return `${key}-${String(nextSequence(key)).padStart(width, '0')}`;
}

export function uuid(): string {
  return randomUUID();
}

export function resetSequences(): void {
  counters.clear();
}
