/**
 * Sinh file src/infrastructure/persistence/seed/seed-data.json cho bản MVP (mục 1.9 Deployment view).
 * Chạy: npm run seed. Kết quả luôn giống nhau vì dùng bộ sinh số ngẫu nhiên có hạt giống cố định.
 *
 * Thời điểm trong seed được ghi dạng "số phút so với lúc server khởi động" (âm = trong quá khứ),
 * để dữ liệu demo luôn khớp với ngày giờ thực tế khi chạy.
 */
const fs = require('fs');
const path = require('path');

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(261009);
const between = (a, b) => Math.round(a + rand() * (b - a));

// cap: sức chứa chỗ đỗ, free: chỗ trống, chargers: số cổng sạc, freeCh: cổng trống, faulty: cổng lỗi,
// needsCharging / inspection: số xe ở trạng thái tương ứng (phần còn lại là xe Sẵn sàng)
const hubs = [
  { hubId: 'H01', name: 'Metro ĐHQG', locationName: 'Ga ĐHQG · Lối A', lat: 10.87, lng: 106.804, cap: 60, free: 26, chargers: 6, freeCh: 3, faulty: 0, needsCharging: 1, inspection: 1 },
  { hubId: 'H02', name: 'Ký túc xá khu A', locationName: 'Cổng chính KTX A', lat: 10.883, lng: 106.806, cap: 50, free: 42, chargers: 6, freeCh: 5, faulty: 0, needsCharging: 2, inspection: 1 },
  { hubId: 'H03', name: 'Ký túc xá khu B', locationName: 'Nhà B1 · KTX B', lat: 10.8835, lng: 106.7955, cap: 60, free: 5, chargers: 6, freeCh: 1, faulty: 0, needsCharging: 1, inspection: 0 },
  { hubId: 'H04', name: 'ĐH Bách khoa', locationName: 'Cơ sở Dĩ An', lat: 10.8805, lng: 106.8085, cap: 50, free: 13, chargers: 6, freeCh: 3, faulty: 0, needsCharging: 1, inspection: 0 },
  { hubId: 'H05', name: 'ĐH Khoa học Tự nhiên', locationName: 'Cổng Linh Trung', lat: 10.8755, lng: 106.7995, cap: 40, free: 11, chargers: 6, freeCh: 0, faulty: 2, needsCharging: 1, inspection: 1 },
  { hubId: 'H06', name: 'ĐH KHXH & Nhân văn', locationName: 'Sảnh nhà điều hành', lat: 10.8722, lng: 106.8016, cap: 40, free: 10, chargers: 6, freeCh: 2, faulty: 0, needsCharging: 0, inspection: 0 },
  { hubId: 'H07', name: 'ĐH Quốc tế', locationName: 'Sân nhà A', lat: 10.8775, lng: 106.8012, cap: 45, free: 17, chargers: 6, freeCh: 4, faulty: 0, needsCharging: 1, inspection: 0 },
  { hubId: 'H08', name: 'ĐH Công nghệ Thông tin', locationName: 'Cổng chính UIT', lat: 10.8698, lng: 106.799, cap: 50, free: 15, chargers: 6, freeCh: 2, faulty: 0, needsCharging: 0, inspection: 1 },
  { hubId: 'H09', name: 'ĐH Kinh tế – Luật', locationName: 'Sảnh học thuật', lat: 10.8705, lng: 106.795, cap: 40, free: 16, chargers: 6, freeCh: 4, faulty: 0, needsCharging: 0, inspection: 0 },
  { hubId: 'H10', name: 'Thư viện Trung tâm', locationName: 'Quảng trường TV', lat: 10.876, lng: 106.803, cap: 40, free: 13, chargers: 6, freeCh: 3, faulty: 0, needsCharging: 1, inspection: 0 },
  { hubId: 'H11', name: 'Khu dịch vụ sinh viên', locationName: 'Trục dịch vụ D1', lat: 10.879, lng: 106.805, cap: 45, free: 15, chargers: 6, freeCh: 4, faulty: 0, needsCharging: 0, inspection: 0 },
  { hubId: 'H12', name: 'Nhà điều hành ĐHQG', locationName: 'Sảnh trung tâm', lat: 10.8738, lng: 106.806, cap: 40, free: 13, chargers: 6, freeCh: 3, faulty: 0, needsCharging: 0, inspection: 0 },
];

// Xe được đặt tên cố định cho các kịch bản demo (khớp mockup UC04, UC07, UC16)
const named = {
  H01: [
    { id: 'EV-012', type: 'E_MOTORBIKE', battery: 82, status: 'AVAILABLE' },
    { id: 'EV-027', type: 'E_MOTORBIKE', battery: 68, status: 'AVAILABLE' },
    { id: 'EB-018', type: 'E_BIKE', battery: 76, status: 'AVAILABLE' },
    { id: 'EV-031', type: 'E_MOTORBIKE', battery: 9, status: 'NEEDS_CHARGING' },
    { id: 'XE-108', type: 'E_BIKE', battery: 54, status: 'NEEDS_INSPECTION' },
  ],
  H02: [
    { id: 'EV-044', type: 'E_MOTORBIKE', battery: 28, status: 'AVAILABLE' },
    { id: 'EB-072', type: 'E_BIKE', battery: 47, status: 'NEEDS_INSPECTION' },
  ],
  H03: [
    { id: 'XE-B021', type: 'E_BIKE', battery: 96, status: 'AVAILABLE' },
    { id: 'XE-B008', type: 'E_BIKE', battery: 93, status: 'AVAILABLE' },
    { id: 'XE-B032', type: 'E_BIKE', battery: 91, status: 'AVAILABLE' },
    { id: 'XE-B015', type: 'E_BIKE', battery: 88, status: 'AVAILABLE' },
    { id: 'XE-B027', type: 'E_BIKE', battery: 85, status: 'AVAILABLE' },
    { id: 'XE-B011', type: 'E_BIKE', battery: 82, status: 'AVAILABLE' },
    { id: 'XE-B019', type: 'E_BIKE', battery: 79, status: 'AVAILABLE' },
  ],
  H04: [{ id: 'EB-207', type: 'E_BIKE', battery: 15, status: 'NEEDS_CHARGING' }],
  H05: [
    { id: 'EB-115', type: 'E_BIKE', battery: 52, status: 'AVAILABLE' },
    { id: 'EV-090', type: 'E_MOTORBIKE', battery: 61, status: 'NEEDS_INSPECTION' },
  ],
  H08: [
    { id: 'EV-018', type: 'E_MOTORBIKE', battery: 46, status: 'AVAILABLE' },
    { id: 'XE-014', type: 'E_BIKE', battery: 66, status: 'NEEDS_INSPECTION' },
  ],
  H10: [
    { id: 'EB-024', type: 'E_BIKE', battery: 82, status: 'AVAILABLE' },
    { id: 'EB-031', type: 'E_BIKE', battery: 76, status: 'AVAILABLE' },
    { id: 'EV-012B', type: 'E_MOTORBIKE', battery: 12, status: 'NEEDS_CHARGING' },
  ],
};

const usedIds = new Set(Object.values(named).flat().map((v) => v.id));
let evSeq = 100;
let ebSeq = 300;
function nextId(type) {
  let id;
  do {
    id = type === 'E_BIKE' ? `EB-${String(++ebSeq).padStart(3, '0')}` : `EV-${String(++evSeq).padStart(3, '0')}`;
  } while (usedIds.has(id));
  usedIds.add(id);
  return id;
}

const vehicles = [];
const chargingPoints = [];
function addVehicle(hubId, spec) {
  const type = spec.type;
  vehicles.push({
    vehicleId: spec.id,
    vehicleType: type,
    plateNumber: `59-${type === 'E_BIKE' ? 'MĐ' : 'X3'} ${between(100, 999)}.${between(10, 99)}`,
    batteryLevel: spec.battery,
    maxRangeKm: type === 'E_BIKE' ? 45 : 70,
    qrCode: `QR-${spec.id}`,
    smartLockId: `LK-${spec.id}`,
    hubId,
    status: spec.status,
  });
}

for (const h of hubs) {
  const docked = h.cap - h.free;
  const charging = h.chargers - h.freeCh - h.faulty;
  const fixed = named[h.hubId] ?? [];
  const counts = { NEEDS_CHARGING: h.needsCharging, NEEDS_INSPECTION: h.inspection, CHARGING: charging };
  for (const f of fixed) {
    if (counts[f.status] !== undefined) counts[f.status]--;
    addVehicle(h.hubId, f);
  }
  let remaining = docked - fixed.length;
  const make = (status, n, lo, hi) => {
    for (let i = 0; i < Math.max(0, n); i++, remaining--) {
      const type = rand() < 0.5 ? 'E_BIKE' : 'E_MOTORBIKE';
      addVehicle(h.hubId, { id: nextId(type), type, battery: between(lo, hi), status });
    }
  };
  make('CHARGING', counts.CHARGING, 25, 85);
  make('NEEDS_CHARGING', counts.NEEDS_CHARGING, 6, 18);
  make('NEEDS_INSPECTION', counts.NEEDS_INSPECTION, 30, 70);
  make('AVAILABLE', remaining, 32, 98);

  for (let i = 1; i <= h.chargers; i++) {
    const code = `CS-${String(i).padStart(2, '0')}`;
    const faulty = h.hubId === 'H05' && (i === 5 || i === 6);
    chargingPoints.push({ pointId: `${h.hubId}-${code}`, hubId: h.hubId, pointCode: code, powerKw: i <= 2 ? 7.4 : 3.6, faulty });
  }
}

// Xe đang được sinh viên khác sử dụng (phiên thuê nền)
const backgroundStudents = [];
const backgroundRentals = [];
const hubIds = hubs.map((h) => h.hubId);
for (let i = 1; i <= 60; i++) {
  const sid = `U-BG-${String(i).padStart(3, '0')}`;
  backgroundStudents.push({
    userId: sid,
    username: `sv${String(i).padStart(3, '0')}`,
    fullName: `Sinh viên ${String(i).padStart(3, '0')}`,
    email: `sv${String(i).padStart(3, '0')}@vnuhcm.edu.vn`,
    studentCode: `24${String(50000 + i)}`,
    university: 'ĐHQG-HCM',
  });
  const type = rand() < 0.5 ? 'E_BIKE' : 'E_MOTORBIKE';
  const id = nextId(type);
  vehicles.push({
    vehicleId: id,
    vehicleType: type,
    plateNumber: `59-${type === 'E_BIKE' ? 'MĐ' : 'X3'} ${between(100, 999)}.${between(10, 99)}`,
    batteryLevel: between(30, 90),
    maxRangeKm: type === 'E_BIKE' ? 45 : 70,
    qrCode: `QR-${id}`,
    smartLockId: `LK-${id}`,
    hubId: null,
    status: 'IN_USE',
  });
  backgroundRentals.push({ studentId: sid, vehicleId: id, pickupHubId: hubIds[i % hubIds.length], startedMinutesAgo: between(3, 55) });
}

// Tài khoản riêng cho các thành viên kiểm thử (tester01–tester10), mỗi người 1 xe cá nhân để thử UC05/UC06.
const testers = Array.from({ length: 10 }, (_, k) => {
  const i = k + 1;
  const n = String(i).padStart(2, '0');
  const moto = i % 2 === 1;
  return {
    userId: `U-TS-${String(i).padStart(3, '0')}`,
    username: `tester${n}`,
    password: '123456',
    fullName: `Tester ${n}`,
    email: `tester${n}@vnuhcm.edu.vn`,
    studentCode: `24599${n}`,
    university: 'ĐHQG-HCM',
    vehicle: {
      vehicleId: `DK-T${n}`,
      ownerId: `U-TS-${String(i).padStart(3, '0')}`,
      vehicleType: moto ? 'E_MOTORBIKE' : 'E_BIKE',
      plateNumber: `${moto ? '59-X3' : '59-MĐ'} 9${n}.${n}`,
      batteryLevel: 30 + i * 4,
      maxRangeKm: moto ? 80 : 50,
      registrationTag: `DK-T${n}`,
      modelName: moto ? 'VinFast Evo200' : 'Yadea i8',
    },
  };
});

const seed = {
  version: 1,
  generatedFor: 'Smart E-Mobility Hub – MVP demo (Submission 4)',
  hubs: hubs.map(({ hubId, name, locationName, lat, lng, cap }) => ({ hubId, name, locationName, latitude: lat, longitude: lng, radiusMeters: 60, totalParkingCapacity: cap })),
  chargingPoints,
  vehicles,
  operators: [
    { userId: 'U-OP-001', username: 'admin', password: 'admin123', fullName: 'Quản trị vận hành', email: 'admin@ehub.vn', operatorCode: 'VH-001', shiftSchedule: 'Ca hành chính 07:00–17:00', assignedZone: 'Khu đô thị ĐHQG-HCM' },
    { userId: 'U-OP-002', username: 'operator2', password: 'admin123', fullName: 'Trần Thu Hà', email: 'ha.tran@ehub.vn', operatorCode: 'VH-002', shiftSchedule: 'Ca chiều 13:00–22:00', assignedZone: 'Khu đô thị ĐHQG-HCM' },
  ],
  students: [
    { userId: 'U-SV-001', username: 'minh.nguyen', password: '123456', fullName: 'Nguyễn Minh', email: 'minh.nguyen@vnuhcm.edu.vn', studentCode: '2452001', university: 'ĐH Bách khoa' },
    { userId: 'U-SV-002', username: 'an.le', password: '123456', fullName: 'Lê An', email: 'an.le@vnuhcm.edu.vn', studentCode: '2452002', university: 'ĐH Khoa học Tự nhiên' },
    { userId: 'U-SV-003', username: 'bao.tran', password: '123456', fullName: 'Trần Bảo', email: 'bao.tran@vnuhcm.edu.vn', studentCode: '2452003', university: 'ĐH Quốc tế' },
    { userId: 'U-SV-004', username: 'chi.pham', password: '123456', fullName: 'Phạm Chi', email: 'chi.pham@vnuhcm.edu.vn', studentCode: '2452004', university: 'ĐH Kinh tế – Luật' },
    ...backgroundStudents.map((s) => ({ ...s, password: '123456' })),
    ...testers.map(({ vehicle, ...s }) => s),
  ],
  privateVehicles: [
    { vehicleId: 'DK-0420', ownerId: 'U-SV-001', vehicleType: 'E_MOTORBIKE', plateNumber: '59-X3 123.45', batteryLevel: 35, maxRangeKm: 80, registrationTag: 'DK-0420', modelName: 'VinFast Evo200' },
    { vehicleId: 'DK-0421', ownerId: 'U-SV-002', vehicleType: 'E_BIKE', plateNumber: '59-MĐ 456.78', batteryLevel: 40, maxRangeKm: 50, registrationTag: 'DK-0421', modelName: 'Yadea i8' },
    { vehicleId: 'DK-0412', ownerId: 'U-SV-003', vehicleType: 'E_MOTORBIKE', plateNumber: '59-X3 412.12', batteryLevel: 34, maxRangeKm: 80, registrationTag: 'DK-0412', modelName: 'VinFast Feliz S' },
    { vehicleId: 'DK-0415', ownerId: 'U-SV-004', vehicleType: 'E_MOTORBIKE', plateNumber: '59-X3 415.15', batteryLevel: 41, maxRangeKm: 80, registrationTag: 'DK-0415', modelName: 'Dat Bike Weaver' },
    ...testers.map((s) => s.vehicle),
  ],
  fieldStaff: [
    { staffId: 'NV-01', fullName: 'Nguyễn Minh Tuấn', phone: '0901 234 561', currentZone: 'KTX A – KTX B' },
    { staffId: 'NV-02', fullName: 'Lê Hoàng Phúc', phone: '0901 234 562', currentZone: 'Ga Metro – Nhà điều hành' },
    { staffId: 'NV-03', fullName: 'Trần Quốc Bảo', phone: '0901 234 563', currentZone: 'Khu các trường' },
    { staffId: 'NV-04', fullName: 'Võ Thị Lan', phone: '0901 234 564', currentZone: 'Thư viện – Khu dịch vụ' },
  ],
  // Đăng ký sạc của sinh viên: thời điểm tính theo phút so với đầu ca sạc kế tiếp
  chargingRequests: [
    { studentId: 'U-SV-003', privateVehicleId: 'DK-0412', hubId: 'H01', slotStartFromShift: 30, slotMinutes: 60, createdMinutesAgo: 95 },
    { studentId: 'U-SV-004', privateVehicleId: 'DK-0415', hubId: 'H03', slotStartFromShift: 60, slotMinutes: 60, createdMinutesAgo: 62 },
  ],
  backgroundRentals,
  rentalHistory: [
    { studentId: 'U-SV-001', vehicleId: 'EB-031', pickupHubId: 'H02', returnHubId: 'H01', endedMinutesAgo: 1460, durationMinutes: 18, distanceKm: 2.6 },
    { studentId: 'U-SV-001', vehicleId: 'EV-012', pickupHubId: 'H01', returnHubId: 'H04', endedMinutesAgo: 2890, durationMinutes: 24, distanceKm: 4.1 },
  ],
  incidents: [
    { id: 'SC-0136', hubId: 'H05', resourceId: 'EV-090', resourceType: 'SHARED_VEHICLE', faultType: 'VEHICLE_DAMAGE', description: 'Đèn pha không sáng, phanh sau mòn. Đã giao kỹ thuật kiểm tra.', reportedBy: 'UC08 · Sinh viên 014', createdMinutesAgo: 180, status: 'IN_PROGRESS', priority: 'NORMAL', staffId: 'NV-03' },
    { id: 'SC-0137', hubId: 'H05', resourceId: 'CS-06', resourceType: 'CHARGING_POINT', faultType: 'CHARGER_FAILURE', description: 'Cổng sạc CS-06 báo lỗi quá nhiệt, đã ngắt nguồn.', reportedBy: 'AUTO-07', createdMinutesAgo: 140, status: 'IN_PROGRESS', priority: 'HIGH', staffId: 'NV-03' },
    { id: 'SC-0138', hubId: 'H02', resourceId: 'EB-072', resourceType: 'SHARED_VEHICLE', faultType: 'LOCK_UNLOCK_FAILURE', description: 'Khóa LK-EB-072 không phản hồi lệnh khóa sau 2 lần gửi.', reportedBy: 'AUTO-07', createdMinutesAgo: 36, status: 'OPEN', priority: 'LOW' },
    { id: 'SC-0139', hubId: 'H01', resourceId: 'XE-108', resourceType: 'SHARED_VEHICLE', faultType: 'VEHICLE_DAMAGE', description: 'Phanh trước không ăn, có tiếng kêu khi bóp phanh. Sinh viên đã trả xe tại Hub và gửi báo hỏng.', reportedBy: 'UC08 · Sinh viên 027', createdMinutesAgo: 27, status: 'OPEN', priority: 'HIGH' },
    { id: 'SC-0140', hubId: 'H11', resourceId: 'GW-H11', resourceType: 'PARKING_SLOT', faultType: 'IOT_CONNECTION_LOSS', description: 'Bộ thu phát cảm biến chỗ đỗ GW-H11 mất tín hiệu khoảng 3 phút.', reportedBy: 'AUTO-07', createdMinutesAgo: 22, status: 'OPEN', priority: 'NORMAL' },
    { id: 'SC-0141', hubId: 'H08', resourceId: 'XE-014', resourceType: 'SHARED_VEHICLE', faultType: 'LOCK_UNLOCK_FAILURE', description: 'Mở khóa XE-014 thất bại sau 2 lần gửi lệnh (khóa LK-XE-014).', reportedBy: 'AUTO-07', createdMinutesAgo: 19, status: 'OPEN', priority: 'HIGH' },
    { id: 'SC-0142', hubId: 'H05', resourceId: 'CS-05', resourceType: 'CHARGING_POINT', faultType: 'CHARGER_FAILURE', description: 'Cổng sạc CS-05 ngừng cấp điện giữa phiên sạc.', reportedBy: 'AUTO-07', createdMinutesAgo: 17, status: 'OPEN', priority: 'URGENT' },
    { id: 'SC-0130', hubId: 'H07', resourceId: 'EV-101', resourceType: 'SHARED_VEHICLE', faultType: 'VEHICLE_DAMAGE', description: 'Gương chiếu hậu bị gãy, đã thay.', reportedBy: 'UC08 · Sinh viên 003', createdMinutesAgo: 600, status: 'RESOLVED', priority: 'LOW', staffId: 'NV-02' },
    { id: 'SC-0131', hubId: 'H09', resourceId: 'GW-H09', resourceType: 'PARKING_SLOT', faultType: 'IOT_CONNECTION_LOSS', description: 'Mất kết nối ngắn, đã tự khôi phục.', reportedBy: 'AUTO-07', createdMinutesAgo: 540, status: 'RESOLVED', priority: 'NORMAL' },
  ],
  transferHistory: [
    { id: 'DP-HIST-003', sourceHubId: 'H04', targetHubId: 'H01', vehicleCount: 4, priority: 'NORMAL', staffId: 'NV-02', createdMinutesAgo: 200, completedMinutesAgo: 150 },
    { id: 'DP-HIST-002', sourceHubId: 'H12', targetHubId: 'H07', vehicleCount: 3, priority: 'NORMAL', staffId: 'NV-01', createdMinutesAgo: 320, completedMinutesAgo: 280 },
  ],
};

const out = path.join(__dirname, '..', 'src', 'infrastructure', 'persistence', 'seed', 'seed-data.json');
fs.writeFileSync(out, JSON.stringify(seed, null, 2) + '\n');
const count = (s) => vehicles.filter((v) => v.status === s).length;
console.log(`Đã ghi ${out}`);
console.log(`Hub: ${hubs.length}, xe: ${vehicles.length} (sẵn sàng ${count('AVAILABLE')}, đang dùng ${count('IN_USE')}, đang sạc ${count('CHARGING')}, cần sạc ${count('NEEDS_CHARGING')}, cần kiểm tra ${count('NEEDS_INSPECTION')}), cổng sạc: ${chargingPoints.length}`);
