import type { Language } from '../types/api';
import { en } from './en';
import { vi, type TranslationKey } from './vi';

export type { TranslationKey };
export type TranslateFn = (key: TranslationKey | string, params?: Record<string, string | number>) => string;

const dictionaries: Record<Language, Record<string, string>> = { VI: vi, EN: en };

/** Dịch một khóa theo ngôn ngữ, thay {tham số}. Thiếu khóa thì trả lại chính khóa để dễ phát hiện. */
export function translate(language: Language, key: string, params?: Record<string, string | number>): string {
  const template = dictionaries[language][key] ?? dictionaries.VI[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name) => (params[name] !== undefined ? String(params[name]) : `{${name}}`));
}

export function createTranslator(language: Language): TranslateFn {
  return (key, params) => translate(language, key, params);
}

export { vi, en };
