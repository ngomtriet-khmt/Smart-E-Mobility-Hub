import { SystemConfig } from '../valueobjects';
import type { Hub } from './hub';
import type { NetworkSnapshot } from './network-snapshot';
import type { Operator } from './operator';
import type { SimulationResult } from './simulation-result';
import type { SimulationScenario } from './simulation-scenario';

/** Phiên mô phỏng What-if – UC17–UC21. */
export class WhatIfSimulation {
  /** Composition: WhatIfSimulation ◆— SimulationResult. */
  private result: SimulationResult | null = null;

  constructor(
    private readonly simulationId: string,
    private readonly createdBy: Operator,
    /** Composition: WhatIfSimulation ◆— NetworkSnapshot. */
    private readonly snapshot: NetworkSnapshot,
    /** Composition: WhatIfSimulation ◆— SimulationScenario. */
    private scenario: SimulationScenario,
    private readonly createdAt: Date,
  ) {}

  getSimulationId(): string {
    return this.simulationId;
  }

  getCreatedBy(): Operator {
    return this.createdBy;
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getSnapshot(): NetworkSnapshot {
    return this.snapshot;
  }

  getScenario(): SimulationScenario {
    return this.scenario;
  }

  setScenario(scenario: SimulationScenario): void {
    this.scenario = scenario;
  }

  getResult(): SimulationResult | null {
    return this.result;
  }

  resetToBaseline(): void {
    this.snapshot.restoreBaseline();
    this.result = null;
  }

  attachResult(result: SimulationResult): void {
    this.result = result;
  }

  /**
   * UC17 Exception 3: phương án chỉ được áp dụng khi trạng thái thật chưa thay đổi lớn
   * so với bản gốc (mọi Hub còn trực tuyến, số xe khả dụng lệch không quá 30%).
   */
  isCompatibleWithLive(liveHubs: Hub[]): boolean {
    return this.snapshot.getBaselineHubSnapshots().every((base) => {
      const live = liveHubs.find((h) => h.getHubId() === base.getHubId());
      if (!live || !live.isOnline()) return false;
      const now = live.getAvailableVehicleCount(SystemConfig.MIN_RENTAL_BATTERY_PCT);
      const before = base.getAvailableVehicles();
      return Math.abs(now - before) <= Math.max(5, before * 0.3);
    });
  }
}
