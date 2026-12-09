/**
 * Bản đồ 2D sơ đồ hóa khu đô thị ĐHQG-HCM (đề bài không yêu cầu bản đồ 3D / bản đồ thật).
 * Hai client dùng chung phép chiếu tọa độ và các khối nền để vẽ SVG giống nhau.
 */
export interface MapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export const CAMPUS_BOUNDS: MapBounds = { minLat: 10.8665, maxLat: 10.8865, minLng: 106.7915, maxLng: 106.8115 };

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 1000;

/** Chiếu (lat, lng) sang tọa độ khung vẽ 1000 × 1000 (bắc ở trên). */
export function project(lat: number, lng: number, bounds: MapBounds = CAMPUS_BOUNDS): { x: number; y: number } {
  const x = ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * MAP_WIDTH;
  const y = (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * MAP_HEIGHT;
  return { x, y };
}

export interface MapShape {
  kind: 'road' | 'water' | 'block' | 'green';
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  label?: string;
}

/** Khối nền tĩnh: đường chính, hồ đá, các khuôn viên (tọa độ theo khung 1000 × 1000). */
export const CAMPUS_SHAPES: MapShape[] = [
  { kind: 'green', x: 0, y: 0, w: 1000, h: 1000 },
  { kind: 'water', x: 640, y: 690, w: 300, h: 220, r: 110, label: 'Hồ đá' },
  { kind: 'water', x: 60, y: 760, w: 160, h: 120, r: 60 },
  { kind: 'block', x: 70, y: 70, w: 230, h: 150, r: 18, label: 'KTX khu B' },
  { kind: 'block', x: 680, y: 60, w: 250, h: 160, r: 18, label: 'KTX khu A' },
  { kind: 'block', x: 360, y: 260, w: 200, h: 170, r: 18, label: 'Khu các trường' },
  { kind: 'block', x: 600, y: 330, w: 170, h: 150, r: 18, label: 'Thư viện' },
  { kind: 'block', x: 110, y: 560, w: 210, h: 170, r: 18, label: 'UIT · KT-L' },
  { kind: 'block', x: 520, y: 560, w: 200, h: 120, r: 18, label: 'Nhà điều hành' },
  { kind: 'road', x: -20, y: 470, w: 1040, h: 46, r: 23, label: 'Đường chính' },
  { kind: 'road', x: 470, y: -20, w: 40, h: 1040, r: 20 },
  { kind: 'road', x: 820, y: -20, w: 34, h: 1040, r: 17 },
  { kind: 'road', x: 240, y: 230, w: 30, h: 640, r: 15 },
  { kind: 'road', x: 60, y: 860, w: 880, h: 34, r: 17, label: 'Metro số 1' },
];

export interface Landmark {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

/** Địa điểm để chọn vị trí xuất phát thủ công (UC01 Alt 2). */
export const LANDMARKS: Landmark[] = [
  { id: 'metro', name: 'Ga Metro ĐHQG', latitude: 10.87, longitude: 106.804 },
  { id: 'ktx-a', name: 'Ký túc xá khu A', latitude: 10.883, longitude: 106.806 },
  { id: 'ktx-b', name: 'Ký túc xá khu B', latitude: 10.8835, longitude: 106.7955 },
  { id: 'bk', name: 'Đại học Bách Khoa (Dĩ An)', latitude: 10.8805, longitude: 106.8085 },
  { id: 'khtn', name: 'ĐH Khoa học Tự nhiên', latitude: 10.8755, longitude: 106.7995 },
  { id: 'uit', name: 'ĐH Công nghệ Thông tin', latitude: 10.8698, longitude: 106.799 },
  { id: 'qt', name: 'ĐH Quốc tế', latitude: 10.8775, longitude: 106.8012 },
  { id: 'tv', name: 'Thư viện Trung tâm', latitude: 10.876, longitude: 106.803 },
  { id: 'ndh', name: 'Nhà điều hành ĐHQG', latitude: 10.8738, longitude: 106.806 },
];

/** Khoảng cách haversine (mét) – dùng ở client để sắp xếp nhanh khi chưa gọi server. */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}
