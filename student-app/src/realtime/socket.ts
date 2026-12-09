import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import { WS_URL } from '../api/config';
import { baseUI } from '../state/base-ui';

/** Kết nối WebSocket để nhận khuyến nghị Hub thay thế (UC21) và thông báo đơn hết hạn (AUTO-05). */
let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(WS_URL, { transports: ['websocket'], auth: { token: baseUI.getState().token } });
    socket.on('connect', () => socket?.emit('auth', { token: baseUI.getState().token }));
  }
  return socket;
}

export function disconnectRealtime(): void {
  socket?.disconnect();
  socket = null;
}

export function useRealtime<T = unknown>(event: string, handler: (payload: T) => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const s = getSocket();
    const fn = (p: T) => ref.current(p);
    s.on(event, fn);
    return () => {
      s.off(event, fn);
    };
  }, [event]);
}

/**
 * Tải lại dữ liệu của màn hình khi dữ liệu của chính tài khoản đổi ở nơi khác:
 * - server báo "self:changed" (phiên khác của cùng tài khoản vừa đặt, hủy, nhận, trả…) hoặc "reservation:expired" (AUTO-05)
 * - người dùng quay lại ứng dụng hoặc tab trình duyệt (phòng khi WebSocket bị ngắt).
 */
export function useSelfRefresh(reload: () => void): void {
  const ref = useRef(reload);
  ref.current = reload;
  useRealtime('self:changed', () => ref.current());
  useRealtime('reservation:expired', () => ref.current());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') ref.current();
    });
    const onFocus = () => ref.current();
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('focus', onFocus);
    return () => {
      sub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('focus', onFocus);
    };
  }, []);
}
