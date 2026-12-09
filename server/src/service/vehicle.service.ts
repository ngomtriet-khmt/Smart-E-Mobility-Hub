import { Inject, Injectable } from '@nestjs/common';
import type { Hub, PrivateVehicle, SharedVehicle } from '../domain/entities';
import type { IRepository } from './port';
import { PRIVATE_VEHICLE_REPOSITORY, SHARED_VEHICLE_REPOSITORY } from './tokens';

/** Service dùng chung về phương tiện – UC01, UC02, UC04, UC07, UC08, UC14, UC15. */
@Injectable()
export class VehicleService {
  constructor(
    @Inject(SHARED_VEHICLE_REPOSITORY) private readonly sharedVehicles: IRepository<SharedVehicle>,
    @Inject(PRIVATE_VEHICLE_REPOSITORY) private readonly privateVehicles: IRepository<PrivateVehicle>,
  ) {}

  findById(vehicleId: string): SharedVehicle | null {
    return this.sharedVehicles.findById(vehicleId);
  }

  /** Tìm theo mã QR hoặc mã xe in trên phương tiện (UC07 Alt 1). Không phân biệt hoa thường. */
  findByCode(qrOrCode: string): SharedVehicle | null {
    const code = qrOrCode.trim().toUpperCase();
    return (
      this.sharedVehicles
        .findAll()
        .find((v) => v.getVehicleId().toUpperCase() === code || v.getQrCode().toUpperCase() === code) ?? null
    );
  }

  findPrivateVehicleById(vehicleId: string): PrivateVehicle | null {
    return this.privateVehicles.findById(vehicleId);
  }

  isVehicleAvailable(vehicleId: string, minBatteryPct: number): boolean {
    return this.findById(vehicleId)?.isAvailableForBooking(minBatteryPct) ?? false;
  }

  /** Xe đủ điều kiện điều chuyển tại Hub (UC15 bước 4): Sẵn sàng, đủ pin, ưu tiên pin cao. */
  getEligibleTransferVehicles(hub: Hub, minBatteryPct: number): SharedVehicle[] {
    return hub
      .getVehicles()
      .filter((v) => v.isEligibleForTransfer(minBatteryPct))
      .sort((a, b) => b.getBatteryLevel() - a.getBatteryLevel());
  }

  getAllSharedVehicles(): SharedVehicle[] {
    return this.sharedVehicles.findAll();
  }
}
