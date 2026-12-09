import { CAMPUS_BOUNDS, LANDMARKS, type Landmark } from '@ehub/ui-common';
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';

/**
 * LocationService (UC01) – vị trí hiện tại của sinh viên.
 * Dùng GPS thật nếu được cấp quyền và đang ở trong khu đô thị ĐHQG.
 * Ngoài khu vực (ví dụ khi demo ở nhà) thì dùng một địa điểm chọn tay, đúng UC01 Alt 2 "chọn vị trí thủ công".
 */
export interface CurrentPlace {
  name: string;
  latitude: number;
  longitude: number;
  source: 'GPS' | 'MANUAL';
}

const DEFAULT = LANDMARKS[0];
let place: CurrentPlace = { name: DEFAULT.name, latitude: DEFAULT.latitude, longitude: DEFAULT.longitude, source: 'MANUAL' };
let permission: 'unknown' | 'granted' | 'denied' = 'unknown';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function insideCampus(lat: number, lng: number): boolean {
  return lat >= CAMPUS_BOUNDS.minLat && lat <= CAMPUS_BOUNDS.maxLat && lng >= CAMPUS_BOUNDS.minLng && lng <= CAMPUS_BOUNDS.maxLng;
}

export const locationService = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  getPlace: () => place,
  getPermission: () => permission,

  choose(landmark: Landmark) {
    place = { name: landmark.name, latitude: landmark.latitude, longitude: landmark.longitude, source: 'MANUAL' };
    emit();
  },

  /** Xin quyền vị trí. Trả về false khi bị từ chối (UC01 Exception: chưa cấp quyền định vị). */
  async requestGps(): Promise<boolean> {
    try {
      const res = await Location.requestForegroundPermissionsAsync();
      permission = res.granted ? 'granted' : 'denied';
      if (!res.granted) {
        emit();
        return false;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (insideCampus(pos.coords.latitude, pos.coords.longitude)) {
        place = { name: 'GPS', latitude: pos.coords.latitude, longitude: pos.coords.longitude, source: 'GPS' };
      }
      emit();
      return true;
    } catch {
      permission = 'denied';
      emit();
      return false;
    }
  },
};

export function useCurrentPlace(): CurrentPlace {
  return useSyncExternalStore(locationService.subscribe, locationService.getPlace, locationService.getPlace);
}
