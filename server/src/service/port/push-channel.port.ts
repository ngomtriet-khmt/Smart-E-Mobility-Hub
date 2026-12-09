/** Kênh đẩy dữ liệu tới client (WebSocket) – hiện thực ở api/websocket. */
export type PushAudience = 'operators' | 'students' | 'all' | { userId: string };

export interface IPushChannel {
  publish(event: string, payload: unknown, audience?: PushAudience): void;
}
