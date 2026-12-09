import { BaseUI, LoginUI, type Palette, type TranslateFn } from '@ehub/ui-common';
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'ehub.operator.session';

/** Một thể hiện BaseUI cho toàn bộ Operator Web Portal (OperatorWebUI kế thừa trạng thái này). */
export const baseUI = new BaseUI(import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api', {
  load() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    } catch {
      return null;
    }
  },
  save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* trình duyệt chặn lưu trữ */
    }
  },
});

export const loginUI = new LoginUI(baseUI, true);
export const api = baseUI.api;

export function useBaseUI() {
  return useSyncExternalStore(baseUI.subscribe, baseUI.getState);
}

/** Bộ dịch theo ngôn ngữ hiện tại, tự cập nhật khi đổi Tiếng Việt / English. */
export function useT(): TranslateFn {
  useBaseUI();
  return baseUI.t;
}

export function usePalette(): Palette {
  useBaseUI();
  return baseUI.palette;
}
