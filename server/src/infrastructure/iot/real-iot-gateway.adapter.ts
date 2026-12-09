import { Logger } from '@nestjs/common';
import { CommandResult, GeoPoint, TelemetryRecord } from '../../domain/valueobjects';
import type { IIoTGateway } from '../../service/interfaces';

/**
 * Hiện thực IIoTGateway cho thiết bị thật (Adapter tới MQTT broker, mục 1.5 Deployment view).
 * Bản MVP không có thiết bị nên lớp này chỉ là khung: bootstrap chỉ chọn nó khi IOT_MODE=real
 * và mọi lệnh trả về "chưa cấu hình" để không làm hỏng nghiệp vụ.
 */
export class RealIoTGatewayAdapter implements IIoTGateway {
  private readonly logger = new Logger('RealIoTGatewayAdapter');

  constructor(
    private readonly endpointUrl: string,
    private readonly timeoutMs: number = 5000,
  ) {
    this.logger.warn(`Đang dùng RealIoTGatewayAdapter (${endpointUrl}, timeout ${timeoutMs} ms) – chưa có broker MQTT trong bản MVP.`);
  }

  fetchAllTelemetry(): TelemetryRecord[] {
    throw new Error(`Chưa kết nối được MQTT broker ${this.endpointUrl}`);
  }

  getVehicleTelemetry(_vehicleId: string): TelemetryRecord | null {
    return null;
  }

  sendUnlockCommand(vehicleId: string, _lockId: string): CommandResult {
    return new CommandResult(false, 'NOT_CONFIGURED', `Chưa cấu hình broker cho ${vehicleId}.`, new Date());
  }

  sendLockCommand(vehicleId: string, _lockId: string): CommandResult {
    return new CommandResult(false, 'NOT_CONFIGURED', `Chưa cấu hình broker cho ${vehicleId}.`, new Date());
  }

  pingDevice(_deviceId: string): boolean {
    return false;
  }

  onDeviceRepaired(_deviceId: string): void {
    // Thiết bị thật tự báo lại trạng thái qua telemetry, không cần thao tác.
  }

  confirmVehicleLocations(vehicleIds: string[]): (GeoPoint | null)[] {
    return vehicleIds.map(() => null);
  }
}
