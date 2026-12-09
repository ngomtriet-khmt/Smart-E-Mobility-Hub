import { Provider } from '@nestjs/common';
import { APP_CONFIG, AppConfig, loadAppConfig } from '../common/config/app-config';
import type { Hub, SharedVehicle } from '../domain/entities';
import {
  Alert,
  FieldStaff,
  IncidentReport,
  PrivateVehicle,
  RentalSession,
  Reservation,
  TransferRequest,
  User,
  WhatIfSimulation,
} from '../domain/entities';
import { InMemoryResourceLock } from '../infrastructure/cache/in-memory-resource-lock';
import { RealIoTGatewayAdapter } from '../infrastructure/iot/real-iot-gateway.adapter';
import { SimulatedIoTGateway } from '../infrastructure/iot/simulated-iot-gateway';
import { InMemoryRepository } from '../infrastructure/persistence/in-memory.repository';
import { HttpSimulationEngineClient } from '../infrastructure/simulation-client/http-simulation-engine.client';
import { RealtimeGateway } from '../api/websocket/realtime.gateway';
import { DistanceCapacityRecommender } from '../service/strategy/distance-capacity-recommender';
import { PriorityChargingScheduler } from '../service/strategy/priority-charging-scheduler';
import type { IRepository } from '../service/port';
import {
  ALERT_REPOSITORY,
  CHARGING_SCHEDULER,
  FIELD_STAFF_REPOSITORY,
  HUB_RECOMMENDER,
  HUB_REPOSITORY,
  INCIDENT_REPOSITORY,
  IOT_GATEWAY,
  PRIVATE_VEHICLE_REPOSITORY,
  PUSH_CHANNEL,
  RENTAL_REPOSITORY,
  RESERVATION_REPOSITORY,
  RESOURCE_LOCK,
  SHARED_VEHICLE_REPOSITORY,
  SIMULATION_ENGINE,
  SIMULATION_REPOSITORY,
  TRANSFER_REPOSITORY,
  USER_REPOSITORY,
} from '../service/tokens';

/**
 * Cấu hình DI – nơi duy nhất chọn hiện thực cho interface và port (AD-5, AD-8, AD-10).
 * Đổi IoT thật / giả lập, repository bộ nhớ / PostgreSQL chỉ cần sửa file này.
 */
const repo = <T>(token: symbol, idOf: (e: T) => string): Provider => ({ provide: token, useFactory: () => new InMemoryRepository<T>(idOf) });

export const infrastructureProviders: Provider[] = [
  { provide: APP_CONFIG, useFactory: (): AppConfig => loadAppConfig() },

  // persistence (IRepository) – repository trong bộ nhớ nạp seed-data.json
  repo<User>(USER_REPOSITORY, (u) => u.getUserId()),
  repo<FieldStaff>(FIELD_STAFF_REPOSITORY, (s) => s.getStaffId()),
  repo<Hub>(HUB_REPOSITORY, (h) => h.getHubId()),
  repo<SharedVehicle>(SHARED_VEHICLE_REPOSITORY, (v) => v.getVehicleId()),
  repo<PrivateVehicle>(PRIVATE_VEHICLE_REPOSITORY, (v) => v.getVehicleId()),
  repo<Reservation>(RESERVATION_REPOSITORY, (r) => r.getReservationId()),
  repo<RentalSession>(RENTAL_REPOSITORY, (r) => r.getRentalId()),
  repo<Alert>(ALERT_REPOSITORY, (a) => a.getAlertId()),
  repo<IncidentReport>(INCIDENT_REPOSITORY, (i) => i.getIncidentId()),
  repo<TransferRequest>(TRANSFER_REPOSITORY, (t) => t.getRequestId()),
  repo<WhatIfSimulation>(SIMULATION_REPOSITORY, (s) => s.getSimulationId()),

  // cache (IResourceLock)
  { provide: RESOURCE_LOCK, useFactory: () => new InMemoryResourceLock() },

  // iot (IIoTGateway): IOT_MODE=real → RealIoTGatewayAdapter, mặc định → SimulatedIoTGateway
  {
    provide: IOT_GATEWAY,
    inject: [APP_CONFIG, HUB_REPOSITORY, SHARED_VEHICLE_REPOSITORY],
    useFactory: (config: AppConfig, hubs: IRepository<Hub>, vehicles: IRepository<SharedVehicle>) =>
      config.iotMode === 'real' ? new RealIoTGatewayAdapter(config.iotEndpointUrl, config.iotCommandTimeoutMs) : new SimulatedIoTGateway(hubs, vehicles, 0),
  },

  // simulation-client (ISimulationEngine)
  { provide: SIMULATION_ENGINE, inject: [APP_CONFIG], useFactory: (config: AppConfig) => new HttpSimulationEngineClient(config.simulationBaseUrl) },

  // strategy (AD-10)
  { provide: CHARGING_SCHEDULER, useFactory: () => new PriorityChargingScheduler(20.0, 50) },
  { provide: HUB_RECOMMENDER, useFactory: () => new DistanceCapacityRecommender(3) },

  // websocket (IPushChannel)
  RealtimeGateway,
  { provide: PUSH_CHANNEL, useExisting: RealtimeGateway },
];
