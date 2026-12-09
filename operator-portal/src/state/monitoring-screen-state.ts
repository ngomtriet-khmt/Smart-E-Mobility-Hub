/** MonitoringScreenState – trạng thái màn hình UC11 (state-chart 4.3), đặt ở operator-portal theo Development view. */
export enum MonitoringScreenState {
  CLOSED = 'CLOSED',
  MONITORING = 'MONITORING',
  IOT_DISCONNECTED = 'IOT_DISCONNECTED',
}

export function nextMonitoringState(iotConnected: boolean): MonitoringScreenState {
  return iotConnected ? MonitoringScreenState.MONITORING : MonitoringScreenState.IOT_DISCONNECTED;
}
