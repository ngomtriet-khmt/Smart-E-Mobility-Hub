import { Clock } from '../../common/util/clock';
import type { Hub, SharedVehicle } from '../../domain/entities';
import { SharedVehicleStatus } from '../../domain/enums';
import { CommandResult, GeoPoint, TelemetryRecord } from '../../domain/valueobjects';
import type { IIoTGateway } from '../../service/interfaces';
import type { IRepository } from '../../service/port';

/**
 * Hiện thực IIoTGateway bằng dữ liệu giả lập trong tiến trình (AD-5, mục 1.9).
 * Có thể tiêm lỗi thiết bị để demo các luồng ngoại lệ của UC07, UC08, UC11, UC14.
 */
export class SimulatedIoTGateway implements IIoTGateway {
  private faultyDeviceIds = new Set<string>();
  /** Lỗi cho N lệnh kế tiếp của một khóa (demo "thất bại lần đầu, thành công khi thử lại"). */
  private failNextCommands = new Map<string, number>();
  private vehicleLocationOverrides = new Map<string, GeoPoint>();
  private disconnected = false;
  private paused = false;

  constructor(
    private readonly simulatedHubs: IRepository<Hub>,
    private readonly simulatedVehicles: IRepository<SharedVehicle>,
    private simulateFailureRate: number = 0.0,
  ) {}

  fetchAllTelemetry(): TelemetryRecord[] {
    if (this.disconnected) throw new Error('Không kết nối được bộ giả lập IoT');
    const now = Clock.now();
    const records: TelemetryRecord[] = [];

    for (const hub of this.simulatedHubs.findAll()) {
      if (this.faultyDeviceIds.has(`GW-${hub.getHubId()}`)) continue;
      records.push(new TelemetryRecord(`GW-${hub.getHubId()}`, null, hub.getHubId(), hub.getCoordinates(), 100, 'ONLINE', now));
    }

    for (const v of this.simulatedVehicles.findAll()) {
      if (this.faultyDeviceIds.has(v.getVehicleId())) continue;
      const hub = v.getCurrentHub();
      if (hub && this.faultyDeviceIds.has(`GW-${hub.getHubId()}`)) continue;
      records.push(this.buildRecord(v, now, true));
    }
    return records;
  }

  getVehicleTelemetry(vehicleId: string): TelemetryRecord | null {
    if (this.disconnected || this.faultyDeviceIds.has(vehicleId)) return null;
    const v = this.simulatedVehicles.findById(vehicleId);
    return v ? this.buildRecord(v, Clock.now(), false) : null;
  }

  sendUnlockCommand(vehicleId: string, lockId: string): CommandResult {
    return this.executeCommand(vehicleId, lockId, 'UNLOCK');
  }

  sendLockCommand(vehicleId: string, lockId: string): CommandResult {
    return this.executeCommand(vehicleId, lockId, 'LOCK');
  }

  pingDevice(deviceId: string): boolean {
    return !this.disconnected && !this.faultyDeviceIds.has(deviceId);
  }

  confirmVehicleLocations(vehicleIds: string[]): (GeoPoint | null)[] {
    return vehicleIds.map((id) => {
      if (this.faultyDeviceIds.has(id)) return null;
      return this.vehicleLocationOverrides.get(id) ?? this.simulatedVehicles.findById(id)?.getCurrentLocation() ?? null;
    });
  }

  /** Kỹ thuật viên sửa xong: gỡ lỗi của thiết bị, kèm khóa thông minh nếu thiết bị là xe. */
  onDeviceRepaired(deviceId: string): void {
    this.clearDeviceFault(deviceId);
    const lockId = this.simulatedVehicles.findById(deviceId)?.getSmartLockId();
    if (lockId) this.clearDeviceFault(lockId);
  }

  /** Trạng thái giả lập của một xe, để màn hình Chuyến đi hiển thị đúng lỗi đang bật. */
  getVehicleSimState(vehicleId: string, lockId: string) {
    const override = this.vehicleLocationOverrides.get(vehicleId) ?? null;
    return {
      vehicleId,
      lockId,
      signalLost: this.disconnected || this.faultyDeviceIds.has(vehicleId),
      networkDisconnected: this.disconnected,
      lockFailNext: this.failNextCommands.get(lockId) ?? 0,
      lockFaulty: this.faultyDeviceIds.has(lockId),
      locationOverride: override,
    };
  }

  /** Đưa một xe về bình thường: bỏ vị trí giả lập và mọi lỗi đã tiêm cho xe và khóa của xe. */
  resetVehicle(vehicleId: string, lockId: string): void {
    this.vehicleLocationOverrides.delete(vehicleId);
    this.clearDeviceFault(vehicleId);
    this.clearDeviceFault(lockId);
  }

  // ---------------- điều khiển bộ giả lập (dùng cho demo) ----------------
  injectDeviceFault(deviceId: string): void {
    this.faultyDeviceIds.add(deviceId);
  }

  clearDeviceFault(deviceId: string): void {
    this.faultyDeviceIds.delete(deviceId);
    this.failNextCommands.delete(deviceId);
  }

  failNext(deviceId: string, count: number): void {
    if (count <= 0) this.failNextCommands.delete(deviceId);
    else this.failNextCommands.set(deviceId, count);
  }

  setVehicleLocation(vehicleId: string, point: GeoPoint | null): void {
    if (point) this.vehicleLocationOverrides.set(vehicleId, point);
    else this.vehicleLocationOverrides.delete(vehicleId);
  }

  setDisconnected(disconnected: boolean): void {
    this.disconnected = disconnected;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  getState() {
    return {
      disconnected: this.disconnected,
      paused: this.paused,
      simulateFailureRate: this.simulateFailureRate,
      faultyDeviceIds: [...this.faultyDeviceIds],
      failNextCommands: Object.fromEntries(this.failNextCommands),
      vehicleLocationOverrides: [...this.vehicleLocationOverrides.entries()].map(([id, p]) => ({
        vehicleId: id,
        latitude: p.getLatitude(),
        longitude: p.getLongitude(),
      })),
    };
  }

  reset(): void {
    this.faultyDeviceIds.clear();
    this.failNextCommands.clear();
    this.vehicleLocationOverrides.clear();
    this.disconnected = false;
    this.paused = false;
    this.simulateFailureRate = 0;
  }

  private executeCommand(vehicleId: string, lockId: string, kind: 'LOCK' | 'UNLOCK'): CommandResult {
    const now = Clock.now();
    const pending = this.failNextCommands.get(lockId) ?? 0;
    if (pending > 0) {
      this.failNextCommands.set(lockId, pending - 1);
      return new CommandResult(false, 'NO_ACK', `Khóa ${lockId} không phản hồi lệnh ${kind}.`, now);
    }
    if (this.disconnected || this.faultyDeviceIds.has(lockId) || Math.random() < this.simulateFailureRate) {
      return new CommandResult(false, 'NO_ACK', `Khóa ${lockId} không phản hồi lệnh ${kind}.`, now);
    }
    return new CommandResult(true, null, `${kind} ${vehicleId} thành công.`, now);
  }

  /** Sinh bản ghi kế tiếp: xe đang dùng hao pin, xe đang sạc tăng pin. */
  private buildRecord(v: SharedVehicle, now: Date, advance: boolean): TelemetryRecord {
    let battery = v.getBatteryLevel();
    if (advance && !this.paused) {
      if (v.getStatus() === SharedVehicleStatus.IN_USE) battery -= 0.05;
      if (v.getStatus() === SharedVehicleStatus.CHARGING) battery += 0.15;
    }
    const hub = v.getCurrentHub();
    const location = this.vehicleLocationOverrides.get(v.getVehicleId()) ?? (hub ? hub.getCoordinates() : v.getCurrentLocation());
    return new TelemetryRecord(
      v.getVehicleId(),
      v.getVehicleId(),
      hub?.getHubId() ?? '',
      location,
      Math.min(100, Math.max(0, battery)),
      v.getStatus(),
      now,
    );
  }
}
