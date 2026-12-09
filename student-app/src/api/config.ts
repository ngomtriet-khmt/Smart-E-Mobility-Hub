import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Địa chỉ e-SmartHub Server.
 * - EXPO_PUBLIC_API_URL nếu có (đặt trong .env).
 * - Web: cùng máy với trình duyệt → localhost.
 * - Điện thoại thật / máy ảo: lấy IP máy đang chạy Expo từ hostUri (điện thoại phải cùng mạng Wi-Fi).
 */
function resolveHost(): string {
  if (Platform.OS === 'web') return typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const hostUri = Constants.expoConfig?.hostUri ?? '';
  const host = hostUri.split(':')[0];
  if (host) return host;
  return Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
}

const explicit = process.env.EXPO_PUBLIC_API_URL;
export const API_BASE_URL = explicit && explicit.length > 0 ? explicit : `http://${resolveHost()}:3000/api`;
export const WS_URL = API_BASE_URL.replace(/\/api\/?$/, '');
