import type {
  AllocationView,
  HubDetailView,
  HubRecommendationView,
  HubView,
  PrivateVehicleView,
  RentalView,
  ReservationView,
  ResourceType,
  TripSummaryView,
  ValidationView,
  VehicleType,
  VehicleView,
} from '@ehub/ui-common';
import { api } from '../state/base-ui';

/** api-client của student-app: mỗi hàm tương ứng một method controller phía server (UC01–UC08). */
export type SearchOutcome = 'FOUND' | 'NO_NEARBY_SHOW_ALTERNATIVES' | 'NONE_IN_NETWORK';
export type PickupCase = 'WALK_IN' | 'OWN_RESERVATION' | 'OTHER_RESERVATION_CONFLICT' | 'EXPIRED_RESERVATION_WALK_IN';
export interface GeoPointInput {
  latitude: number;
  longitude: number;
}

/** Trạng thái giả lập IoT của một xe (đọc từ server). */
export interface DemoVehicleState {
  vehicleId: string;
  lockId: string;
  signalLost: boolean;
  networkDisconnected: boolean;
  lockFailNext: number;
  lockFaulty: boolean;
  location: { mode: 'HUB' | 'OUTSIDE'; hubId?: string; hubName?: string } | null;
  filledHubs: string[];
}

export const studentApi = {
  // UC01 – UC02 (HubSearchController)
  criteria: (type?: ResourceType) => api.get<{ resourceType: ResourceType; radiusMeters: number }>(`/search/criteria${type ? `?type=${type}` : ''}`),
  searchHubs: (body: { resourceType: ResourceType; vehicleType?: VehicleType; origin: GeoPointInput; destination?: GeoPointInput }) =>
    api.post<{ outcome: SearchOutcome; radiusMeters: number; hubs: HubRecommendationView[] }>('/search/hubs', body),
  hubsAround: (p: GeoPointInput) => api.get<HubRecommendationView[]>(`/hubs?lat=${p.latitude}&lng=${p.longitude}`),
  hubDetail: (hubId: string) => api.get<HubDetailView>(`/hubs/${hubId}`),
  bookableVehicles: (hubId: string, type?: VehicleType) => api.get<{ hub: HubView; isStale: boolean; vehicles: VehicleView[] }>(`/hubs/${hubId}/bookable-vehicles${type ? `?type=${type}` : ''}`),
  alternatives: (hubId: string, type: ResourceType) => api.get<HubRecommendationView[]>(`/hubs/${hubId}/alternatives?type=${type}`),
  vehicle: (vehicleId: string) => api.get<VehicleView>(`/vehicles/${vehicleId}`),

  // UC03 – UC06 (ReservationController)
  startReservation: (type: ResourceType) => api.post<{ ok: boolean }>('/reservations/start', { type }),
  myReservations: () => api.get<ReservationView[]>('/reservations/mine'),
  privateVehicles: () => api.get<PrivateVehicleView[]>('/reservations/private-vehicles'),
  reserveVehicle: (hubId: string, vehicleId: string) => api.post<AllocationView>('/reservations/vehicle', { hubId, vehicleId }),
  validateParking: (hubId: string, arrivalTime: string) => api.post<ValidationView>('/reservations/parking/validate', { hubId, arrivalTime }),
  reserveParking: (hubId: string, arrivalTime: string, privateVehicleId?: string) => api.post<AllocationView>('/reservations/parking', { hubId, arrivalTime, privateVehicleId }),
  chargingSlots: (hubId: string, date: string) => api.get<{ date: string; slots: { start: string; end: string; freePoints: number }[] }>(`/reservations/charging/slots?hubId=${hubId}&date=${date}`),
  validateCharging: (hubId: string, date: string, slotStart: string, slotEnd: string, privateVehicleId?: string) =>
    api.post<ValidationView>('/reservations/charging/validate', { hubId, date, slotStart, slotEnd, privateVehicleId }),
  registerCharging: (body: { hubId: string; privateVehicleId: string; date: string; slotStart: string; slotEnd: string }) => api.post<AllocationView>('/reservations/charging', body),
  cancelReservation: (id: string) => api.delete<ReservationView>(`/reservations/${id}`),

  // UC07 (PickupController)
  scan: (code: string, location?: GeoPointInput) => api.post<{ pickupCase: PickupCase; vehicle: VehicleView; reservation: ReservationView | null }>('/pickup/scan', { code, location }),
  resolveConflict: (reservationId: string, cancelOld: boolean) => api.post<{ reservation: ReservationView; reservedVehicle: VehicleView }>('/pickup/resolve-conflict', { reservationId, cancelOld }),
  confirmPickup: (vehicleId: string) => api.post<{ rental: RentalView; unlockAttempts: number; hubAfter: HubView }>('/pickup/confirm', { vehicleId }),
  pickupAlternatives: (hubId: string) => api.get<VehicleView[]>(`/pickup/alternatives?hubId=${hubId}`),

  // Chuyến đi + UC08 (ReturnController)
  currentRental: () => api.get<RentalView | null>('/rentals/current'),
  history: () => api.get<RentalView[]>('/rentals/history'),
  returnCheck: (rentalId: string) => api.post<{ rental: RentalView; hub: HubView; batteryLevel: number; lockAttempts: number }>(`/rentals/${rentalId}/return-check`),
  confirmReturn: (rentalId: string, body: { returnHubId: string; isDamaged: boolean; damageDescription?: string }) =>
    api.post<{ summary: TripSummaryView; rental: RentalView; lockFailed: boolean; finalStatus: string; queuedForCharging: boolean; hubAfter: HubView }>(`/rentals/${rentalId}/return`, body),

  // Công cụ demo: đặt vị trí xe / lỗi khóa trong bộ giả lập IoT
  demoVehicleLocation: (vehicleId: string, mode: 'HUB' | 'OUTSIDE' | 'CLEAR', hubId?: string) => api.post('/demo/vehicle-location', { vehicleId, mode, hubId }),
  demoFault: (deviceId: string, failNext?: number) => api.post('/demo/iot/fault', { deviceId, failNext }),
  demoClearFault: (deviceId: string) => api.delete(`/demo/iot/fault/${encodeURIComponent(deviceId)}`),
  demoVehicleState: (vehicleId: string) => api.get<DemoVehicleState>(`/demo/vehicle/${encodeURIComponent(vehicleId)}`),
  demoVehicleNormal: (vehicleId: string) => api.post<DemoVehicleState>(`/demo/vehicle/${encodeURIComponent(vehicleId)}/normal`, {}),
};
