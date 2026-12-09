import { Module, OnModuleInit } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { SelfChangeInterceptor } from '../api/security/self-change.interceptor';
import { AuthRoutes } from '../api/routes/auth.routes';
import { ChargingScheduleRoutes } from '../api/routes/charging-schedule.routes';
import { DemoRoutes } from '../api/routes/demo.routes';
import { DispatchRoutes } from '../api/routes/dispatch.routes';
import { HealthRoutes } from '../api/routes/health.routes';
import { HubSearchRoutes } from '../api/routes/hub-search.routes';
import { IncidentRoutes } from '../api/routes/incident.routes';
import { MonitoringRoutes } from '../api/routes/monitoring.routes';
import { RentalRoutes } from '../api/routes/rental.routes';
import { ReservationRoutes } from '../api/routes/reservation.routes';
import { SimulationRoutes } from '../api/routes/simulation.routes';
import { AuthGuard } from '../api/security/auth.guard';
import { DomainExceptionFilter } from '../api/security/domain-exception.filter';
import { TokenStore } from '../api/security/token.store';
import {
  AuthController,
  ChargingScheduleController,
  DispatchController,
  HubSearchController,
  IncidentController,
  MonitoringController,
  PickupController,
  ReservationController,
  ReturnController,
  SimulationController,
} from '../controller';
import { SeedLoader } from '../infrastructure/persistence/seed.loader';
import { AutomationJobs } from '../infrastructure/scheduling/automation-jobs';
import {
  ChargingService,
  HubService,
  IncidentService,
  NotificationService,
  OverloadMonitorService,
  RentalService,
  ReservationService,
  TelemetryService,
  VehicleService,
} from '../service';
import { infrastructureProviders } from './di-config';

const services = [
  HubService,
  VehicleService,
  ReservationService,
  RentalService,
  ChargingService,
  NotificationService,
  IncidentService,
  OverloadMonitorService,
  TelemetryService,
];

const controllers = [
  AuthController,
  HubSearchController,
  ReservationController,
  PickupController,
  ReturnController,
  MonitoringController,
  IncidentController,
  DispatchController,
  ChargingScheduleController,
  SimulationController,
];

const routers = [
  HealthRoutes,
  AuthRoutes,
  HubSearchRoutes,
  ReservationRoutes,
  RentalRoutes,
  MonitoringRoutes,
  IncidentRoutes,
  DispatchRoutes,
  ChargingScheduleRoutes,
  SimulationRoutes,
  DemoRoutes,
];

/** Gói toàn bộ e-SmartHub Server: api → controller → service → domain, infrastructure hiện thực port. */
@Module({
  controllers: routers,
  providers: [
    ...infrastructureProviders,
    ...services,
    ...controllers,
    TokenStore,
    SeedLoader,
    AutomationJobs,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: DomainExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: SelfChangeInterceptor },
  ],
})
export class AppModule implements OnModuleInit {
  constructor(private readonly seedLoader: SeedLoader) {}

  onModuleInit(): void {
    this.seedLoader.load();
  }
}
