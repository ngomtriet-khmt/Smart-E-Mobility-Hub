import { Inject, Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Clock } from '../../common/util/clock';
import { resetSequences, seedSequence } from '../../common/util/id.util';
import { addMinutes, startOfNextHour, toDateKey } from '../../common/util/time.util';
import {
  ChargingPoint,
  ChargingRequest,
  FieldStaff,
  Hub,
  IncidentReport,
  Operator,
  PrivateVehicle,
  RentalSession,
  Reservation,
  SharedVehicle,
  Student,
  TransferRequest,
  User,
} from '../../domain/entities';
import { IncidentFaultType, IncidentStatus, PriorityLevel, ResourceType, SharedVehicleStatus, VehicleType } from '../../domain/enums';
import { GeoPoint, TimeSlot } from '../../domain/valueobjects';
import type { IRepository } from '../../service/port';
import {
  FIELD_STAFF_REPOSITORY,
  HUB_REPOSITORY,
  INCIDENT_REPOSITORY,
  PRIVATE_VEHICLE_REPOSITORY,
  RENTAL_REPOSITORY,
  RESERVATION_REPOSITORY,
  SHARED_VEHICLE_REPOSITORY,
  TRANSFER_REPOSITORY,
  USER_REPOSITORY,
  ALERT_REPOSITORY,
  SIMULATION_REPOSITORY,
} from '../../service/tokens';

/* eslint-disable @typescript-eslint/no-explicit-any */
type SeedData = any;

/**
 * Nạp seed-data.json vào các repository trong bộ nhớ (AD-8, mục 1.9).
 * Thời điểm trong seed tính tương đối so với lúc khởi động để dữ liệu demo luôn "đang diễn ra".
 */
@Injectable()
export class SeedLoader {
  private readonly logger = new Logger('SeedLoader');

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IRepository<User>,
    @Inject(FIELD_STAFF_REPOSITORY) private readonly staff: IRepository<FieldStaff>,
    @Inject(HUB_REPOSITORY) private readonly hubs: IRepository<Hub>,
    @Inject(SHARED_VEHICLE_REPOSITORY) private readonly vehicles: IRepository<SharedVehicle>,
    @Inject(PRIVATE_VEHICLE_REPOSITORY) private readonly privateVehicles: IRepository<PrivateVehicle>,
    @Inject(RESERVATION_REPOSITORY) private readonly reservations: IRepository<Reservation>,
    @Inject(RENTAL_REPOSITORY) private readonly rentals: IRepository<RentalSession>,
    @Inject(INCIDENT_REPOSITORY) private readonly incidents: IRepository<IncidentReport>,
    @Inject(TRANSFER_REPOSITORY) private readonly transfers: IRepository<TransferRequest>,
    @Inject(ALERT_REPOSITORY) private readonly alerts: IRepository<unknown>,
    @Inject(SIMULATION_REPOSITORY) private readonly simulations: IRepository<unknown>,
  ) {}

  load(): void {
    const file = path.join(__dirname, 'seed', 'seed-data.json');
    const seed: SeedData = JSON.parse(fs.readFileSync(file, 'utf8'));
    const now = Clock.now();
    const ago = (min: number) => addMinutes(now, -min);

    [this.users, this.staff, this.hubs, this.vehicles, this.privateVehicles, this.reservations, this.rentals, this.incidents, this.transfers, this.alerts, this.simulations].forEach((r) => r.clear());
    resetSequences();

    // Hub, cổng sạc
    for (const h of seed.hubs) {
      this.hubs.save(new Hub(h.hubId, h.name, h.locationName, new GeoPoint(h.latitude, h.longitude), h.radiusMeters, h.totalParkingCapacity));
    }
    for (const p of seed.chargingPoints) {
      const point = new ChargingPoint(p.pointId, p.pointCode, p.powerKw);
      if (p.faulty) point.markFaulty();
      this.hubs.findById(p.hubId)!.addChargingPoint(point);
    }

    // Người dùng
    for (const o of seed.operators) {
      this.users.save(new Operator(o.userId, o.username, User.hashPassword(o.password), o.fullName, o.email, o.operatorCode, o.shiftSchedule, o.assignedZone));
    }
    for (const s of seed.students) {
      this.users.save(new Student(s.userId, s.username, User.hashPassword(s.password), s.fullName, s.email, s.studentCode, s.university));
    }
    for (const pv of seed.privateVehicles) {
      const owner = this.users.findById(pv.ownerId) as Student;
      const vehicle = new PrivateVehicle(pv.vehicleId, pv.vehicleType as VehicleType, pv.plateNumber, pv.batteryLevel, pv.maxRangeKm, owner, pv.registrationTag, pv.modelName);
      owner.registerPrivateVehicle(vehicle);
      this.privateVehicles.save(vehicle);
    }
    for (const f of seed.fieldStaff) this.staff.save(new FieldStaff(f.staffId, f.fullName, f.phone, f.currentZone));

    // Xe dùng chung: đỗ vào Hub rồi chuyển trạng thái theo seed
    const rentalHubOf = new Map<string, string>(seed.backgroundRentals.map((r: any) => [r.vehicleId, r.pickupHubId]));
    for (const v of seed.vehicles) {
      const hub = v.hubId ? this.hubs.findById(v.hubId) : null;
      const startHub = hub ?? this.hubs.findById(rentalHubOf.get(v.vehicleId) ?? 'H01')!;
      const vehicle = new SharedVehicle(v.vehicleId, v.vehicleType, v.plateNumber, v.batteryLevel, v.maxRangeKm, v.qrCode, v.smartLockId, startHub, startHub.getCoordinates());
      this.vehicles.save(vehicle);
      if (!hub) continue;
      hub.dockVehicle(vehicle);
      switch (v.status as SharedVehicleStatus) {
        case SharedVehicleStatus.CHARGING: {
          const point = hub.getChargingPoints().find((p) => p.isFree());
          if (point) {
            vehicle.startCharging();
            point.startCharging(vehicle.getVehicleId());
          } else {
            vehicle.markNeedsCharging();
          }
          break;
        }
        case SharedVehicleStatus.NEEDS_CHARGING:
          vehicle.markNeedsCharging();
          hub.enqueueForCharging(vehicle, vehicle.getBatteryLevel() < 10 ? PriorityLevel.HIGH : PriorityLevel.NORMAL, ago(40));
          break;
        case SharedVehicleStatus.NEEDS_INSPECTION:
          vehicle.markNeedsInspection();
          break;
        default:
          break;
      }
    }

    // Phiên thuê đang diễn ra của sinh viên khác
    let rentalSeq = 0;
    for (const r of seed.backgroundRentals) {
      const student = this.users.findById(r.studentId) as Student;
      const vehicle = this.vehicles.findById(r.vehicleId)!;
      const hub = this.hubs.findById(r.pickupHubId)!;
      vehicle.startUse();
      const session = new RentalSession(`CT-${String(++rentalSeq).padStart(5, '0')}`, student, vehicle, hub, null, ago(r.startedMinutesAgo));
      student.setActiveRental(session);
      this.rentals.save(session);
    }
    for (const h of seed.rentalHistory) {
      const student = this.users.findById(h.studentId) as Student;
      const vehicle = this.vehicles.findById(h.vehicleId)!;
      const session = new RentalSession(`CT-${String(++rentalSeq).padStart(5, '0')}`, student, vehicle, this.hubs.findById(h.pickupHubId)!, null, ago(h.endedMinutesAgo + h.durationMinutes));
      session.updateDistance(h.distanceKm);
      session.complete(ago(h.endedMinutesAgo), this.hubs.findById(h.returnHubId)!);
      this.rentals.save(session);
    }
    seedSequence('CT', rentalSeq);

    // Đăng ký sạc của sinh viên cho ca sạc kế tiếp
    const shiftStart = startOfNextHour(now);
    let requestSeq = 0;
    for (const cr of seed.chargingRequests) {
      const student = this.users.findById(cr.studentId) as Student;
      const pv = this.privateVehicles.findById(cr.privateVehicleId)!;
      const start = addMinutes(shiftStart, cr.slotStartFromShift);
      const request = new ChargingRequest(
        `DS-${String(++requestSeq).padStart(5, '0')}`,
        student,
        this.hubs.findById(cr.hubId)!,
        pv,
        toDateKey(start),
        new TimeSlot(start, addMinutes(start, cr.slotMinutes)),
        ago(cr.createdMinutesAgo),
      );
      this.reservations.save(request);
    }
    seedSequence('DS', requestSeq);

    // Sự cố
    let maxIncident = 0;
    for (const i of seed.incidents) {
      const hub = this.hubs.findById(i.hubId);
      const incident = new IncidentReport(i.id, hub, i.resourceId, i.resourceType as ResourceType, i.faultType as IncidentFaultType, i.description, i.reportedBy, ago(i.createdMinutesAgo));
      incident.setInitialPriority(i.priority as PriorityLevel);
      if (i.status === IncidentStatus.IN_PROGRESS || i.status === IncidentStatus.RESOLVED) {
        const staff = i.staffId ? this.staff.findById(i.staffId) : null;
        incident.classifyAndAssign(i.faultType, i.priority, staff, 'Cô lập tài nguyên, xuất yêu cầu sửa chữa');
        incident.addLog(ago(i.createdMinutesAgo - 5), `Chuyển sang Đang xử lý${staff ? `, giao ${staff.getFullName()}` : ''}.`);
      }
      if (i.status === IncidentStatus.RESOLVED) incident.markResolved(ago(Math.max(1, i.createdMinutesAgo - 60)));
      this.incidents.save(incident);
      maxIncident = Math.max(maxIncident, Number(String(i.id).split('-')[1]));
    }
    seedSequence('SC', maxIncident);

    // Lịch sử điều chuyển
    for (const t of seed.transferHistory) {
      const target = this.hubs.findById(t.targetHubId)!;
      const moved = target.getAvailableVehicles(20).slice(0, t.vehicleCount);
      const req = new TransferRequest(t.id.replace('HIST', toDateKey(now).replace(/-/g, '')), this.hubs.findById(t.sourceHubId)!, target, moved, t.priority, this.staff.findById(t.staffId)!, null, ago(t.createdMinutesAgo));
      moved.forEach((v) => req.recordMoved(v.getVehicleId()));
      req.complete(ago(t.completedMinutesAgo));
      this.transfers.save(req);
    }
    seedSequence(`DP-${toDateKey(now).replace(/-/g, '')}`, 3);

    this.logger.log(
      `Đã nạp seed: ${this.hubs.findAll().length} Hub, ${this.vehicles.findAll().length} xe, ${this.users.findAll().length} người dùng, ${this.incidents.findAll().length} sự cố.`,
    );
  }
}
