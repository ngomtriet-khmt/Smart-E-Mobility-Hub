import type {
  AlertView,
  HubDetailView,
  HubRecommendationView,
  HubView,
  IncidentView,
  PriorityLevel,
  ProposalView,
  ReservationView,
  ScheduleView,
  SimulationResultView,
  SnapshotView,
  StaffView,
  TransferView,
  ValidationView,
} from '@ehub/ui-common';
import { api } from '../core/base-ui';

/** api-client của operator-portal: mỗi hàm tương ứng một method của controller trong class diagram. */
export interface OverviewData {
  iotConnected: boolean;
  lastSyncAt: string | null;
  thresholds: { parkingOverload: number; vehicleShortage: number; minBattery: number; staleSeconds: number };
  totals: Record<string, number>;
  hubs: HubView[];
  alerts: AlertView[];
  incidents: IncidentView[];
}

export interface UsageSample {
  at: string;
  vehiclesInUseRate: number;
  parkingUsedRate: number;
  vehiclesInUse: number;
  parkingUsed: number;
}

export interface DispatchOverview {
  alerts: AlertView[];
  activeRequests: TransferView[];
  history: TransferView[];
  suggestion: { alertId: string; proposal: ProposalView } | null;
  fieldStaff: StaffView[];
}

export interface ChargingContext {
  shift: { start: string; end: string };
  totals: { chargers: number; freeChargers: number; faulty: string[]; pendingRequests: number };
  hubs: { hubId: string; name: string; freeChargers: number; pendingRequests: number; points: { pointId: string; pointCode: string; operational: boolean }[] }[];
  activeSchedule: ScheduleView | null;
  flags: { hubId: string; pointId: string; at: string }[];
  saveFailureSimulated: boolean;
}

export interface Adjustment {
  taskId: string;
  start: string;
  end: string;
  pointId: string;
  priority: PriorityLevel;
}

export interface AppliedAction {
  recommendationId: string;
  type: string;
  ok: boolean;
  detail: string;
}

export interface DemoState {
  iot: {
    disconnected: boolean;
    paused: boolean;
    faultyDeviceIds: string[];
    failNextCommands: Record<string, number>;
    vehicleLocationOverrides: { vehicleId: string }[];
  };
  chargingSaveFailure: boolean;
  filledHubs: string[];
}

export const operatorApi = {
  // UC11–UC13 (MonitoringController)
  overview: () => api.get<OverviewData>('/monitoring/overview'),
  refreshNetwork: () => api.post<{ iotConnected: boolean }>('/monitoring/refresh'),
  usage24h: () => api.get<UsageSample[]>('/monitoring/usage-24h'),
  acknowledgeAlert: (alertId: string) => api.post<AlertView[]>(`/monitoring/alerts/${alertId}/ack`),
  notifications: () => api.get<{ at: string; channel: string; recipient: string; content: string }[]>('/monitoring/notifications'),
  hubs: () => api.get<HubRecommendationView[]>('/hubs'),
  hubDetail: (hubId: string) => api.get<HubDetailView>(`/hubs/${hubId}`),

  // UC14 (IncidentController)
  incidents: () => api.get<IncidentView[]>('/incidents'),
  incident: (id: string) => api.get<IncidentView & { affectedRequests: ReservationView[] }>(`/incidents/${id}`),
  fieldStaff: () => api.get<StaffView[]>('/incidents/field-staff'),
  createIncident: (body: { hubId: string; resourceId: string; resourceType: string; faultType: string; description: string }) =>
    api.post<IncidentView>('/incidents', body),
  retryIoT: (id: string) => api.post<{ restored: boolean; incident: IncidentView }>(`/incidents/${id}/retry-iot`),
  handleIncident: (id: string, body: { faultType: string; priority: string; staffId?: string; plan?: string }) =>
    api.post<{ outcome: { isolated: boolean; vehicleInUse?: boolean; affectedScheduleTasks: boolean; alternativeHubs: string[] }; incident: IncidentView }>(
      `/incidents/${id}/handle`,
      body,
    ),
  closeIncident: (id: string) => api.post<IncidentView>(`/incidents/${id}/close`),

  // UC15 (DispatchController)
  dispatchOverview: () => api.get<DispatchOverview>('/dispatch/overview'),
  proposalFromAlert: (alertId: string) => api.post<{ alertId: string; proposal: ProposalView }>(`/dispatch/proposals/from-alert/${alertId}`),
  manualProposal: (sourceHubId: string, targetHubId: string, selectedVehicleIds?: string[]) =>
    api.post<{ proposal: ProposalView }>('/dispatch/proposals/manual', { sourceHubId, targetHubId, selectedVehicleIds }),
  confirmTransfer: (body: { sourceHubId: string; targetHubId: string; vehicleIds: string[]; priority: PriorityLevel; staffId: string; relatedAlertId?: string }) =>
    api.post<{ request: TransferView | null; removedVehicleIds: string[]; replacementVehicleIds: string[] }>('/dispatch/transfers', body),
  transfer: (id: string) => api.get<TransferView>(`/dispatch/transfers/${id}`),
  reportTransfer: (id: string, success: boolean, damagedVehicleIds: string[] = []) =>
    api.post<TransferView>(`/dispatch/transfers/${id}/report`, { success, damagedVehicleIds }),

  // UC16 (ChargingScheduleController)
  schedule: (regenerate = false) => api.get<{ proposed: ScheduleView | null } & ChargingContext>(`/charging/schedule${regenerate ? '?regenerate=true' : ''}`),
  adjustSchedule: (adjustments: Adjustment[]) =>
    api.post<{ validation: ValidationView; draft: ScheduleView } & ChargingContext>('/charging/schedule/adjust', { adjustments }),
  verifySchedule: () =>
    api.post<{ outcome: 'OK' | 'RESOURCE_CHANGED' | 'MISSING_DATA' | 'NO_SCHEDULE'; validation: ValidationView; proposed: ScheduleView | null } & ChargingContext>(
      '/charging/schedule/verify',
    ),
  approveSchedule: () => api.post<{ saved: boolean; active: ScheduleView | null; proposed: ScheduleView | null }>('/charging/schedule/approve'),

  // UC17–UC21 (SimulationController)
  simulationState: () => api.get<{ maxSurgePct: number; snapshot: SnapshotView | null; result: SimulationResultView | null }>('/simulation'),
  startSimulation: () => api.post<{ maxSurgePct: number; snapshot: SnapshotView }>('/simulation/start'),
  runScenario: (body: {
    scenarioType: string;
    affectedHubIds: string[];
    windowStart: string;
    windowEnd: string;
    demandIncreasePct: number;
    vehicleReductionPct: number;
    failedChargerCount: number;
  }) => api.post<{ result: SimulationResultView; snapshot: SnapshotView }>('/simulation/run', body),
  resetScenario: () => api.post<{ snapshot: SnapshotView | null }>('/simulation/reset'),
  applyRecommendations: (recommendationIds: string[]) => api.post<{ actions: AppliedAction[] }>('/simulation/apply', { recommendationIds }),
  closeSimulation: () => api.post('/simulation/close'),

  // Công cụ demo (bộ giả lập IoT)
  demoState: () => api.get<DemoState>('/demo/state'),
  demoFault: (deviceId: string, failNext?: number) => api.post<DemoState>('/demo/iot/fault', { deviceId, failNext }),
  demoClearFault: (deviceId: string) => api.delete<DemoState>(`/demo/iot/fault/${encodeURIComponent(deviceId)}`),
  demoDisconnect: (enabled: boolean) => api.post<DemoState>('/demo/iot/disconnected', { enabled }),
  demoPause: (enabled: boolean) => api.post<DemoState>('/demo/iot/paused', { enabled }),
  demoFillHub: (hubId: string, enabled: boolean) => api.post<DemoState>(`/demo/hub-fill/${hubId}`, { enabled }),
  demoSaveFailure: (enabled: boolean) => api.post<DemoState>('/demo/charging/save-failure', { enabled }),
  demoTransferArrival: (requestId: string, exceptVehicleIds: string[] = []) => api.post<DemoState>(`/demo/transfer-arrival/${requestId}`, { exceptVehicleIds }),
  demoReset: () => api.post<DemoState>('/demo/reset'),
};
