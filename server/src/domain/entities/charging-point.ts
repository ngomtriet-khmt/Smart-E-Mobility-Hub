import { InvalidStateTransitionError } from '../../common/exception/domain.error';
import { ChargingPointStatus as C } from '../enums';

/** Cổng sạc – thành phần của Hub (state-chart 4.2). */
export class ChargingPoint {
  private status: C = C.FREE;
  private currentVehicleId: string | null = null;

  constructor(
    private readonly pointId: string,
    private readonly pointCode: string,
    private readonly powerKw: number,
  ) {
    if (powerKw <= 0) throw new Error('powerKw phải > 0');
  }

  getPointId(): string {
    return this.pointId;
  }

  getPointCode(): string {
    return this.pointCode;
  }

  getPowerKw(): number {
    return this.powerKw;
  }

  getStatus(): C {
    return this.status;
  }

  getCurrentVehicleId(): string | null {
    return this.currentVehicleId;
  }

  isFree(): boolean {
    return this.status === C.FREE;
  }

  isOperational(): boolean {
    return this.status !== C.FAULTY;
  }

  reserve(): void {
    if (this.status !== C.FREE) throw new InvalidStateTransitionError(`Cổng sạc ${this.pointCode}`, this.status, 'giữ chỗ');
    this.status = C.RESERVED;
  }

  startCharging(vehicleId: string): void {
    if (this.status !== C.FREE && this.status !== C.RESERVED) {
      throw new InvalidStateTransitionError(`Cổng sạc ${this.pointCode}`, this.status, 'bắt đầu sạc');
    }
    this.status = C.CHARGING;
    this.currentVehicleId = vehicleId;
  }

  finishCharging(): void {
    if (this.status === C.FAULTY) return;
    this.status = C.FREE;
    this.currentVehicleId = null;
  }

  markFaulty(): void {
    this.status = C.FAULTY;
    this.currentVehicleId = null;
  }

  restoreToFree(): void {
    this.status = C.FREE;
    this.currentVehicleId = null;
  }
}
