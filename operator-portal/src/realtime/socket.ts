import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { baseUI } from '../core/base-ui';

/** Kết nối WebSocket (IPushChannel phía server) – nhận cập nhật gần thời gian thực cho dashboard. */
let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) {
    socket = io(import.meta.env.VITE_WS_URL ?? 'http://localhost:3000', {
      transports: ['websocket'],
      auth: { token: baseUI.getState().token },
    });
    socket.on('connect', () => socket?.emit('auth', { token: baseUI.getState().token }));
  }
  return socket;
}

export function disconnectRealtime(): void {
  socket?.disconnect();
  socket = null;
}

/** Đăng ký nghe các sự kiện; handler được gọi tối đa mỗi throttleMs một lần. */
export function useRealtime(events: string[], handler: () => void, throttleMs = 1500): void {
  useEffect(() => {
    const s = getSocket();
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const fire = () => {
      const now = Date.now();
      if (now - last >= throttleMs) {
        last = now;
        handler();
      } else if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          last = Date.now();
          handler();
        }, throttleMs - (now - last));
      }
    };
    events.forEach((e) => s.on(e, fire));
    return () => {
      events.forEach((e) => s.off(e, fire));
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events.join(','), throttleMs]);
}
