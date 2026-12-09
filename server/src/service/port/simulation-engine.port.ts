/** Hợp đồng dữ liệu gửi tới What-if Simulation Engine (Python, HTTP/REST). */
export interface EngineHubInput {
  hubId: string;
  hubName: string;
  latitude: number;
  longitude: number;
  totalCapacity: number;
  totalChargers: number;
  availableVehicles: number;
  freeParkingSlots: number;
  freeChargingPoints: number;
  chargingVehicles: number;
  highBatteryChargingVehicles: number;
}

export interface EngineScenarioInput {
  scenarioType: string;
  affectedHubIds: string[];
  windowStart: string;
  windowEnd: string;
  demandIncreasePct: number;
  vehicleReductionPct: number;
  failedChargerCount: number;
}

export interface EngineHubPrediction {
  hubId: string;
  availableVehicles: number;
  freeParkingSlots: number;
  freeChargingPoints: number;
  predictedDemand: number;
  loadStatus: 'BALANCED' | 'OVERLOAD_RISK' | 'DEPLETED';
  loadRatio: number;
}

export interface EngineRecommendation {
  type: 'TRANSFER_VEHICLES' | 'ADJUST_CHARGING_SCHEDULE' | 'REDIRECT_USERS';
  sourceHubId: string | null;
  targetHubId: string | null;
  vehicleCount: number;
  estimatedTimeMinutes: number;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  effectiveness: 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
}

export interface EngineOutput {
  affectedHubCount: number;
  additionalDemandCount: number;
  vehicleShortageCount: number;
  congestionProbabilityPct: number;
  headline: string;
  hubs: EngineHubPrediction[];
  recommendations: EngineRecommendation[];
}

/** Port ISimulationEngine (AD-7, AD-9). */
export interface ISimulationEngine {
  evaluate(hubs: EngineHubInput[], scenario: EngineScenarioInput): Promise<EngineOutput>;
}
