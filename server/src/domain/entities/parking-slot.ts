import { InvalidStateTransitionError } from '../../common/exception/domain.error';
import { ParkingSlotStatus as P } from '../enums';

/** Chỗ đỗ – thành phần của Hub. */
export class ParkingSlot {
  private status: P = P.FREE;
  private occupiedByVehicleId: string | null = null;

  constructor(
    private readonly slotId: string,
    private readonly slotCode: string,
  ) {}

  getSlotId(): string {
    return this.slotId;
  }

  getSlotCode(): string {
    return this.slotCode;
  }

  getStatus(): P {
    return this.status;
  }

  getOccupiedByVehicleId(): string | null {
    return this.occupiedByVehicleId;
  }

  isFree(): boolean {
    return this.status === P.FREE;
  }

  reserve(): void {
    if (this.status !== P.FREE) throw new InvalidStateTransitionError(`Chỗ đỗ ${this.slotCode}`, this.status, 'giữ chỗ');
    this.status = P.RESERVED;
  }

  occupy(vehicleId: string): void {
    if (this.status !== P.FREE && this.status !== P.RESERVED) {
      throw new InvalidStateTransitionError(`Chỗ đỗ ${this.slotCode}`, this.status, 'nhận xe');
    }
    this.status = P.OCCUPIED;
    this.occupiedByVehicleId = vehicleId;
  }

  release(): void {
    if (this.status === P.OUT_OF_SERVICE) return;
    this.status = P.FREE;
    this.occupiedByVehicleId = null;
  }

  markOutOfService(): void {
    this.status = P.OUT_OF_SERVICE;
    this.occupiedByVehicleId = null;
  }
}
