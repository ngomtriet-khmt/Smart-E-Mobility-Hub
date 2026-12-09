import type { Hub } from '../../domain/entities';

/** Mẫu Observer cho cập nhật gần thời gian thực (UC11, AUTO-03, AD-6). */
export interface IHubStateObserver {
  onHubStateUpdated(hub: Hub): void;
}
