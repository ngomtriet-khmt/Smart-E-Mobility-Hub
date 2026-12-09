import AsyncStorage from '@react-native-async-storage/async-storage';
import { BaseUI, LoginUI, type Palette, type TranslateFn } from '@ehub/ui-common';
import { useSyncExternalStore } from 'react';
import { API_BASE_URL } from '../api/config';

const STORAGE_KEY = 'ehub.student.session';

/** BaseUI của Student Mobile App (StudentMobileUI dùng chung trạng thái giao diện này). */
export const baseUI = new BaseUI(API_BASE_URL, {
  load: () => null, // AsyncStorage là bất đồng bộ, nạp qua hydrateSession()
  save(state) {
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
  },
});

export const loginUI = new LoginUI(baseUI, false);
export const api = baseUI.api;

/** Nạp phiên đã lưu và khôi phục người dùng (gọi một lần khi mở ứng dụng). */
export async function hydrateSession(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    baseUI.hydrate(raw ? JSON.parse(raw) : null);
  } catch {
    /* bỏ qua bộ nhớ hỏng */
  }
  await baseUI.restoreSession();
}

export function useBaseUI() {
  return useSyncExternalStore(baseUI.subscribe, baseUI.getState, baseUI.getState);
}

export function useT(): TranslateFn {
  useBaseUI();
  return baseUI.t;
}

export function usePalette(): Palette {
  useBaseUI();
  return baseUI.palette;
}
