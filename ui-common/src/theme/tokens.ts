import type { ThemeMode } from '../types/api';

/**
 * Hệ thống thiết kế chung của nhóm (Sub 2, Bảng 5): xanh dương #0875E8 cho hành động chính,
 * xanh lá / cam / đỏ cho bình thường / cảnh báo / lỗi, Inter cho nội dung, Roboto Mono cho mã và thời gian.
 */
export interface Palette {
  mode: ThemeMode;
  bg: string;
  bgAlt: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  primaryHover: string;
  primarySoft: string;
  primaryText: string;
  success: string;
  successSoft: string;
  successText: string;
  warning: string;
  warningSoft: string;
  warningText: string;
  danger: string;
  dangerSoft: string;
  dangerText: string;
  info: string;
  infoSoft: string;
  neutralSoft: string;
  overlay: string;
  mapLand: string;
  mapRoad: string;
  mapWater: string;
  mapBlock: string;
  chartA: string;
  chartB: string;
  sidebar: string;
  hero: string;
}

export const lightPalette: Palette = {
  mode: 'LIGHT',
  bg: '#F4F6FA',
  bgAlt: '#EEF2F8',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFD',
  border: '#E4E8EF',
  borderStrong: '#CDD5E1',
  text: '#101828',
  textMuted: '#475467',
  textSubtle: '#667085',
  primary: '#0875E8',
  primaryHover: '#0663C7',
  primarySoft: '#E8F2FF',
  primaryText: '#0A5BC2',
  success: '#12B76A',
  successSoft: '#E7F8EF',
  successText: '#067647',
  warning: '#F79009',
  warningSoft: '#FFF4E5',
  warningText: '#B54708',
  danger: '#F04438',
  dangerSoft: '#FEECEB',
  dangerText: '#C01F14',
  info: '#2E90FA',
  infoSoft: '#EAF4FF',
  neutralSoft: '#F2F4F7',
  overlay: 'rgba(16,24,40,0.45)',
  mapLand: '#EEF3EA',
  mapRoad: '#FFFFFF',
  mapWater: '#D6E9FB',
  mapBlock: '#E3E9F1',
  chartA: '#0875E8',
  chartB: '#1FB6C1',
  sidebar: '#FFFFFF',
  hero: '#0F1B2D',
};

export const darkPalette: Palette = {
  mode: 'DARK',
  bg: '#0B1220',
  bgAlt: '#0E1728',
  surface: '#121C2E',
  surfaceAlt: '#16223A',
  border: '#22304A',
  borderStrong: '#30405F',
  text: '#E8EDF6',
  textMuted: '#B4BFD0',
  textSubtle: '#8593AA',
  primary: '#2E8BFF',
  primaryHover: '#4A9DFF',
  primarySoft: '#13294A',
  primaryText: '#7CB6FF',
  success: '#32D583',
  successSoft: '#0F2E22',
  successText: '#6CE9A6',
  warning: '#FDB022',
  warningSoft: '#33240C',
  warningText: '#FEC84B',
  danger: '#F97066',
  dangerSoft: '#3A1513',
  dangerText: '#FDA29B',
  info: '#53B1FD',
  infoSoft: '#102A44',
  neutralSoft: '#1A2639',
  overlay: 'rgba(2,6,15,0.65)',
  mapLand: '#132033',
  mapRoad: '#1E2D45',
  mapWater: '#0F2A47',
  mapBlock: '#1A2840',
  chartA: '#4A9DFF',
  chartB: '#2DD4BF',
  sidebar: '#0F1828',
  hero: '#070D18',
};

export function paletteOf(mode: ThemeMode): Palette {
  return mode === 'DARK' ? darkPalette : lightPalette;
}

export const fonts = {
  sans: 'Inter',
  mono: 'Roboto Mono',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };
