import { UserRole } from '../enums';
import { GeoPoint } from '../valueobjects';
import type { PrivateVehicle } from './private-vehicle';
import type { RentalSession } from './rental-session';
import { User } from './user';

/** Sinh viên – UC01–UC08. */
export class Student extends User {
  private currentLocation: GeoPoint | null = null;
  /** Aggregation: Student ◇— PrivateVehicle. */
  private privateVehicles: PrivateVehicle[] = [];
  private activeRental: RentalSession | null = null;

  constructor(
    userId: string,
    username: string,
    passwordHash: string,
    fullName: string,
    email: string,
    private readonly studentCode: string,
    private readonly university: string,
  ) {
    super(userId, username, passwordHash, fullName, email, UserRole.STUDENT);
  }

  getStudentCode(): string {
    return this.studentCode;
  }

  getUniversity(): string {
    return this.university;
  }

  getCurrentLocation(): GeoPoint | null {
    return this.currentLocation;
  }

  setCurrentLocation(point: GeoPoint | null): void {
    this.currentLocation = point;
  }

  registerPrivateVehicle(vehicle: PrivateVehicle): void {
    if (this.privateVehicles.some((v) => v.getVehicleId() === vehicle.getVehicleId())) {
      throw new Error('Xe cá nhân đã được đăng ký');
    }
    this.privateVehicles.push(vehicle);
  }

  removePrivateVehicle(vehicleId: string): boolean {
    const before = this.privateVehicles.length;
    this.privateVehicles = this.privateVehicles.filter((v) => v.getVehicleId() !== vehicleId);
    return this.privateVehicles.length < before;
  }

  getPrivateVehicles(): PrivateVehicle[] {
    return [...this.privateVehicles];
  }

  hasActiveRental(): boolean {
    return this.activeRental !== null;
  }

  getActiveRental(): RentalSession | null {
    return this.activeRental;
  }

  setActiveRental(session: RentalSession | null): void {
    if (session && this.activeRental && this.activeRental !== session) {
      throw new Error('Sinh viên đang có một phiên thuê chưa kết thúc');
    }
    this.activeRental = session;
  }

  getDashboardRoute(): string {
    return '/student/home';
  }
}
