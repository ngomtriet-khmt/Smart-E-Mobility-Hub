/**
 * Token DI cho interface và port. TypeScript xóa interface khi biên dịch,
 * nên NestJS cần token dạng Symbol để chọn hiện thực lúc chạy (xem bootstrap/di-config.ts).
 */
export const IOT_GATEWAY = Symbol('IIoTGateway');
export const CHARGING_SCHEDULER = Symbol('IChargingScheduler');
export const HUB_RECOMMENDER = Symbol('IHubRecommender');
export const RESOURCE_LOCK = Symbol('IResourceLock');
export const PUSH_CHANNEL = Symbol('IPushChannel');
export const SIMULATION_ENGINE = Symbol('ISimulationEngine');

export const USER_REPOSITORY = Symbol('IRepository<User>');
export const FIELD_STAFF_REPOSITORY = Symbol('IRepository<FieldStaff>');
export const HUB_REPOSITORY = Symbol('IRepository<Hub>');
export const SHARED_VEHICLE_REPOSITORY = Symbol('IRepository<SharedVehicle>');
export const PRIVATE_VEHICLE_REPOSITORY = Symbol('IRepository<PrivateVehicle>');
export const RESERVATION_REPOSITORY = Symbol('IRepository<Reservation>');
export const RENTAL_REPOSITORY = Symbol('IRepository<RentalSession>');
export const ALERT_REPOSITORY = Symbol('IRepository<Alert>');
export const INCIDENT_REPOSITORY = Symbol('IRepository<IncidentReport>');
export const TRANSFER_REPOSITORY = Symbol('IRepository<TransferRequest>');
export const SIMULATION_REPOSITORY = Symbol('IRepository<WhatIfSimulation>');
