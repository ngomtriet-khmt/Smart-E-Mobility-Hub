import { CommandResult, GeoPoint, TelemetryRecord } from '../../domain/valueobjects';

/** Trừu tượng hóa IoT thật / giả lập (mẫu Adapter, AD-5). */
export interface IIoTGateway {
  fetchAllTelemetry(): TelemetryRecord[];
  getVehicleTelemetry(vehicleId: string): TelemetryRecord | null;
  sendUnlockCommand(vehicleId: string, lockId: string): CommandResult;
  sendLockCommand(vehicleId: string, lockId: string): CommandResult;
  pingDevice(deviceId: string): boolean;
  confirmVehicleLocations(vehicleIds: string[]): (GeoPoint | null)[];
  /**
   * UC14 Alt 4: Đơn vị vận hành xác nhận thiết bị đã được kỹ thuật viên sửa xong.
   * Thiết bị thật: không cần làm gì (trạng thái lấy từ telemetry). Bộ giả lập: gỡ lỗi đã tiêm.
   */
  onDeviceRepaired(deviceId: string): void;
}
