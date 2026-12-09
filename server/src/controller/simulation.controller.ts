import { Inject, Injectable } from '@nestjs/common';
import { DomainError, ValidationFailedError } from '../common/exception/domain.error';
import { Clock } from '../common/util/clock';
import { uuid } from '../common/util/id.util';
import {
  CoordinationRecommendation,
  HubSnapshot,
  NetworkSnapshot,
  Operator,
  SimulationResult,
  SimulationScenario,
  WhatIfSimulation,
} from '../domain/entities';
import { HubLoadStatus, PriorityLevel, RecommendationType, SharedVehicleStatus } from '../domain/enums';
import { SystemConfig } from '../domain/valueobjects';
import { ChargingService } from '../service/charging.service';
import { HubService } from '../service/hub.service';
import { NotificationService } from '../service/notification.service';
import type { EngineOutput, IRepository, ISimulationEngine } from '../service/port';
import { SIMULATION_ENGINE, SIMULATION_REPOSITORY } from '../service/tokens';
import { DispatchController } from './dispatch.controller';

export interface AppliedAction {
  recommendationId: string;
  type: RecommendationType;
  ok: boolean;
  detail: string;
}

/** UC17–UC21: mô phỏng What-if trên bản sao trạng thái (AD-7). */
@Injectable()
export class SimulationController {
  /** Bản sao đang chờ chạy kịch bản và phiên mô phỏng hiện tại, giữ theo từng người vận hành. */
  private pendingSnapshots = new Map<string, NetworkSnapshot>();
  private activeSimulations = new Map<string, WhatIfSimulation>();
  private lastEngineOutput = new Map<string, EngineOutput>();

  constructor(
    @Inject(SIMULATION_REPOSITORY) private readonly simulations: IRepository<WhatIfSimulation>,
    @Inject(SIMULATION_ENGINE) private readonly engine: ISimulationEngine,
    private readonly hubService: HubService,
    private readonly dispatchController: DispatchController,
    private readonly chargingService: ChargingService,
    private readonly notificationService: NotificationService,
  ) {}

  /** UC17 bước 2: tạo bản sao tách biệt. Exception 1: quá nửa Hub mất dữ liệu → không khởi tạo được. */
  startWhatIfSimulation(operator: Operator): NetworkSnapshot {
    const hubs = this.hubService.getAllHubs();
    const stale = hubs.filter((h) => h.isDataStale(Clock.now(), SystemConfig.STALE_TELEMETRY_SECONDS));
    if (hubs.length === 0 || stale.length > hubs.length / 2) {
      throw new DomainError('INSUFFICIENT_DATA', 'Chưa đủ dữ liệu vận hành để khởi tạo mô phỏng.', 503, { staleHubs: stale.map((h) => h.getName()) });
    }
    const snapshot = new NetworkSnapshot(uuid(), Clock.now(), hubs.map((h) => new HubSnapshot(h)));
    this.pendingSnapshots.set(operator.getUserId(), snapshot);
    this.activeSimulations.delete(operator.getUserId());
    return snapshot;
  }

  getActiveSimulation(operator: Operator): WhatIfSimulation | null {
    return this.activeSimulations.get(operator.getUserId()) ?? null;
  }

  getPendingSnapshot(operator: Operator): NetworkSnapshot | null {
    return this.activeSimulations.get(operator.getUserId())?.getSnapshot() ?? this.pendingSnapshots.get(operator.getUserId()) ?? null;
  }

  /** UC18–UC20: kiểm tra tham số, mô phỏng trên bản sao, sinh phương án. Hệ thống thật không đổi. */
  async runScenario(operator: Operator, scenario: SimulationScenario): Promise<SimulationResult> {
    const validation = scenario.validateParameters(SystemConfig.getInstance().getMaxScenarioSurgePct());
    if (!validation.isValid()) throw new ValidationFailedError(validation.getErrors(), { fields: validation.getFieldErrors() });
    for (const id of scenario.getAffectedHubIds()) {
      if (!this.hubService.getHubById(id)) throw new ValidationFailedError([`Hub ${id} không tồn tại.`]);
    }

    let simulation = this.activeSimulations.get(operator.getUserId());
    const snapshot = simulation?.getSnapshot() ?? this.pendingSnapshots.get(operator.getUserId()) ?? this.startWhatIfSimulation(operator);
    snapshot.restoreBaseline();
    if (!simulation) {
      simulation = new WhatIfSimulation(uuid(), operator, snapshot, scenario, Clock.now());
      this.activeSimulations.set(operator.getUserId(), simulation);
      this.pendingSnapshots.delete(operator.getUserId());
      this.simulations.save(simulation);
    } else {
      simulation.resetToBaseline();
      simulation.setScenario(scenario);
    }

    const result = await this.evaluateImpactOnSnapshot(operator, snapshot, scenario);
    for (const rec of this.buildRecommendations(operator)) result.addRecommendation(rec);
    simulation.attachResult(result);
    return result;
  }

  /** UC17 Alt 1: khôi phục bản sao về trạng thái gốc. */
  resetScenario(operator: Operator): NetworkSnapshot | null {
    const simulation = this.activeSimulations.get(operator.getUserId());
    simulation?.resetToBaseline();
    return simulation?.getSnapshot() ?? this.pendingSnapshots.get(operator.getUserId()) ?? null;
  }

  /**
   * UC21: kiểm tra tương thích với trạng thái thật rồi thực thi các phương án đã chọn
   * qua DispatchController (UC15), ChargingService (UC16) và NotificationService (AUTO-04).
   */
  applySelectedRecommendations(operator: Operator, selectedRecIds: string[]): AppliedAction[] {
    if (!operator.canApplyWhatIfPlans()) throw new DomainError('FORBIDDEN', 'Tài khoản không có quyền áp dụng phương án.', 403);
    const simulation = this.activeSimulations.get(operator.getUserId());
    const result = simulation?.getResult();
    if (!simulation || !result) throw new DomainError('NO_SIMULATION', 'Chưa có kết quả mô phỏng để áp dụng.', 409);
    if (selectedRecIds.length === 0) throw new DomainError('NO_RECOMMENDATION_SELECTED', 'Chọn ít nhất một phương án.', 422);
    result.getRecommendations().forEach((r) => r.setSelected(selectedRecIds.includes(r.getRecommendationId())));

    if (!simulation.isCompatibleWithLive(this.hubService.getAllHubs())) {
      throw new DomainError('LIVE_STATE_CHANGED', 'Trạng thái thực tế đã thay đổi lớn so với bản sao. Hãy cập nhật bản sao và chạy lại mô phỏng.', 409);
    }

    const actions: AppliedAction[] = [];
    for (const rec of result.getSelectedRecommendations()) {
      actions.push(this.applyOne(rec));
    }
    this.closeSimulation(operator);
    return actions;
  }

  closeSimulation(operator: Operator): void {
    this.activeSimulations.delete(operator.getUserId());
    this.pendingSnapshots.delete(operator.getUserId());
    this.lastEngineOutput.delete(operator.getUserId());
  }

  reset(): void {
    this.activeSimulations.clear();
    this.pendingSnapshots.clear();
    this.lastEngineOutput.clear();
  }

  /** UC19: gửi bản sao và kịch bản sang What-if engine, áp dự báo vào bản sao. */
  private async evaluateImpactOnSnapshot(operator: Operator, snapshot: NetworkSnapshot, scenario: SimulationScenario): Promise<SimulationResult> {
    const hubInputs = snapshot.getHubSnapshots().map((h) => {
      const live = this.hubService.getHubById(h.getHubId());
      const charging = live?.getVehicles().filter((v) => v.getStatus() === SharedVehicleStatus.CHARGING) ?? [];
      return {
        hubId: h.getHubId(),
        hubName: h.getHubName(),
        latitude: h.getLatitude(),
        longitude: h.getLongitude(),
        totalCapacity: h.getTotalCapacity(),
        totalChargers: h.getTotalChargers(),
        availableVehicles: h.getAvailableVehicles(),
        freeParkingSlots: h.getFreeParkingSlots(),
        freeChargingPoints: h.getFreeChargingPoints(),
        chargingVehicles: charging.length,
        highBatteryChargingVehicles: charging.filter((v) => v.getBatteryLevel() > 60).length,
      };
    });
    const output = await this.engine.evaluate(hubInputs, {
      scenarioType: scenario.getScenarioType(),
      affectedHubIds: scenario.getAffectedHubIds(),
      windowStart: scenario.getTimeWindow().getStartTime().toISOString(),
      windowEnd: scenario.getTimeWindow().getEndTime().toISOString(),
      demandIncreasePct: scenario.getDemandIncreasePct(),
      vehicleReductionPct: scenario.getVehicleReductionPct(),
      failedChargerCount: scenario.getFailedChargerCount(),
    });
    for (const p of output.hubs) {
      const h = snapshot.findHubSnapshot(p.hubId);
      if (!h) continue;
      h.applyDelta(p.availableVehicles - h.getAvailableVehicles(), p.freeParkingSlots - h.getFreeParkingSlots(), p.freeChargingPoints - h.getFreeChargingPoints());
      h.setPrediction(p.predictedDemand, p.loadStatus as HubLoadStatus);
    }
    this.lastEngineOutput.set(operator.getUserId(), output);
    return new SimulationResult(output.affectedHubCount, output.additionalDemandCount, output.vehicleShortageCount, output.congestionProbabilityPct, output.headline);
  }

  /** UC20: chuyển phương án do engine sinh ra thành CoordinationRecommendation. */
  private buildRecommendations(operator: Operator): CoordinationRecommendation[] {
    const output = this.lastEngineOutput.get(operator.getUserId());
    return (output?.recommendations ?? []).map(
      (r, i) =>
        new CoordinationRecommendation(
          `PA-${i + 1}`,
          r.type as RecommendationType,
          r.sourceHubId,
          r.targetHubId,
          r.vehicleCount,
          r.estimatedTimeMinutes,
          r.priority as PriorityLevel,
          r.description,
          r.effectiveness,
        ),
    );
  }

  private applyOne(rec: CoordinationRecommendation): AppliedAction {
    const base = { recommendationId: rec.getRecommendationId(), type: rec.getType() };
    try {
      switch (rec.getType()) {
        case RecommendationType.TRANSFER_VEHICLES: {
          const proposal = this.dispatchController.buildManualProposal(rec.getSourceHubId()!, rec.getTargetHubId()!);
          if (!proposal) return { ...base, ok: false, detail: 'Hub nguồn không còn xe đủ điều kiện.' };
          const count = Math.min(rec.getVehicleCount(), proposal.getCandidateVehicles().length, proposal.getTargetHub().getFreeParkingSlotCount());
          const ids = proposal.getCandidateVehicles().slice(0, count).map((v) => v.getVehicleId());
          const staff = this.dispatchController.getAvailableFieldStaff()[0];
          if (!staff || ids.length === 0) return { ...base, ok: false, detail: 'Không có kỹ thuật viên hoặc xe để điều chuyển.' };
          const outcome = this.dispatchController.confirmTransfer(proposal, ids, PriorityLevel.URGENT, staff.getStaffId(), null);
          return outcome.request
            ? { ...base, ok: true, detail: `Đã tạo ${outcome.request.getRequestId()} (${ids.length} xe, ${staff.getFullName()}).` }
            : { ...base, ok: false, detail: 'Một số xe vừa thay đổi trạng thái.' };
        }
        case RecommendationType.ADJUST_CHARGING_SCHEDULE: {
          const n = this.chargingService.pauseNonUrgentChargingTasks(rec.getTargetHubId() ?? rec.getSourceHubId()!, rec.getVehicleCount());
          return { ...base, ok: n > 0, detail: n > 0 ? `Đã tạm dừng sạc ${n} xe đủ pin, chuyển sang Sẵn sàng.` : 'Không có xe đủ pin đang sạc.' };
        }
        case RecommendationType.REDIRECT_USERS: {
          const hub = this.hubService.getHubById(rec.getTargetHubId()!);
          if (!hub) return { ...base, ok: false, detail: 'Không tìm thấy Hub thay thế.' };
          this.notificationService.broadcastHubRedirect(hub, rec.getDescription());
          return { ...base, ok: true, detail: `Đã gửi khuyến nghị dùng ${hub.getName()} tới Student App.` };
        }
        default:
          return { ...base, ok: false, detail: 'Loại phương án không hỗ trợ.' };
      }
    } catch (err) {
      return { ...base, ok: false, detail: (err as Error).message };
    }
  }
}
