import { VehicleType } from '../enums';
import type { Student } from './student';
import { Vehicle } from './vehicle';

/** Xe cá nhân của sinh viên – UC05, UC06. */
export class PrivateVehicle extends Vehicle {
  constructor(
    vehicleId: string,
    vehicleType: VehicleType,
    plateNumber: string,
    batteryLevel: number,
    maxRangeKm: number,
    private readonly owner: Student,
    private readonly registrationTag: string,
    private readonly modelName: string,
  ) {
    super(vehicleId, vehicleType, plateNumber, batteryLevel, maxRangeKm);
  }

  getOwner(): Student {
    return this.owner;
  }

  getRegistrationTag(): string {
    return this.registrationTag;
  }

  getModelName(): string {
    return this.modelName;
  }

  isSharedFleet(): boolean {
    return false;
  }
}
