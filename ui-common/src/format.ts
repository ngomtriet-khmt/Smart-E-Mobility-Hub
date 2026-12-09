import type { Language } from './types/api';

const locale = (lang: Language) => (lang === 'EN' ? 'en-GB' : 'vi-VN');
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Hệ thống phục vụ một khu cố định (Khu đô thị ĐHQG-HCM), nên mọi mốc giờ được hiển thị
 * theo giờ Việt Nam (UTC+7, không có giờ mùa hè), bất kể thiết bị đang đặt múi giờ nào.
 */
export const CAMPUS_TIME_ZONE = 'Asia/Ho_Chi_Minh';
export const CAMPUS_UTC_OFFSET_MINUTES = 7 * 60;
const OFFSET_MS = CAMPUS_UTC_OFFSET_MINUTES * 60_000;

export interface CampusParts {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Tách một thời điểm thành ngày giờ theo giờ Việt Nam. */
export function campusParts(value: string | Date | number = new Date()): CampusParts {
  const shifted = new Date(new Date(value).getTime() + OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  };
}

export function formatTime(value: string | Date | null | undefined, withSeconds = false): string {
  if (!value) return '—';
  const p = campusParts(value);
  return withSeconds ? `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}` : `${pad(p.hour)}:${pad(p.minute)}`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const p = campusParts(value);
  return `${pad(p.day)}/${pad(p.month)}/${p.year}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  return `${formatTime(value)} · ${formatDate(value)}`;
}

export function formatRange(start: string | Date, end: string | Date): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

export function formatWeekday(value: string | Date, lang: Language): string {
  const p = campusParts(value);
  // Dựng lại ngày theo giờ Việt Nam rồi định dạng ở múi UTC để không phụ thuộc thiết bị.
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).toLocaleDateString(locale(lang), {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  });
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatNumber(n: number, digits = 0): string {
  return n.toFixed(digits).replace('.', ',');
}

/** mm:ss hoặc hh:mm:ss từ số giây. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function minutesAgo(value: string | Date): number {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
}

/** Ngày YYYY-MM-DD theo giờ Việt Nam. */
export function toDateKey(d: Date | string | number): string {
  const p = campusParts(d);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Ghép ngày YYYY-MM-DD và giờ HH:mm (giờ Việt Nam) thành ISO. */
export function combineDateTime(dateKey: string, hhmm: string): string {
  const [y, mo, d] = dateKey.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, mi, 0, 0) - OFFSET_MS).toISOString();
}

/** Giữ ngày (theo giờ Việt Nam) của một thời điểm và đặt giờ HH:mm. */
export function withCampusTime(value: string | Date, hhmm: string): string {
  return combineDateTime(toDateKey(value), hhmm);
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[parts.length - 1][0] + parts[0][0]).toUpperCase();
}
