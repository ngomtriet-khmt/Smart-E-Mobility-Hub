import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { SimulationController } from '../../controller/simulation.controller';
import { Operator, SimulationScenario } from '../../domain/entities';
import { UserRole } from '../../domain/enums';
import { SystemConfig, TimeSlot } from '../../domain/valueobjects';
import { ApplyRecommendationsDto, ScenarioDto } from '../dto/requests';
import { simulationResultView, snapshotView } from '../dto/views';
import { CurrentUser, Roles } from '../security/decorators';
import { ValidationFailedError } from '../../common/exception/domain.error';

/** Router của SimulationController – UC17–UC21. */
@Roles(UserRole.OPERATOR)
@Controller('simulation')
export class SimulationRoutes {
  constructor(private readonly simulation: SimulationController) {}

  @Get()
  state(@CurrentUser() operator: Operator) {
    const active = this.simulation.getActiveSimulation(operator);
    const snapshot = this.simulation.getPendingSnapshot(operator);
    return {
      maxSurgePct: SystemConfig.getInstance().getMaxScenarioSurgePct(),
      snapshot: snapshot ? snapshotView(snapshot) : null,
      result: active?.getResult() ? simulationResultView(active.getResult()!) : null,
    };
  }

  @Post('start')
  @HttpCode(200)
  start(@CurrentUser() operator: Operator) {
    return { maxSurgePct: SystemConfig.getInstance().getMaxScenarioSurgePct(), snapshot: snapshotView(this.simulation.startWhatIfSimulation(operator)) };
  }

  @Post('run')
  @HttpCode(200)
  async run(@CurrentUser() operator: Operator, @Body() dto: ScenarioDto) {
    const start = new Date(dto.windowStart);
    const end = new Date(dto.windowEnd);
    if (!(start < end)) throw new ValidationFailedError(['Giờ kết thúc phải sau giờ bắt đầu.'], { fields: { timeWindow: 'Giờ kết thúc phải sau giờ bắt đầu.' } });
    const scenario = new SimulationScenario(dto.scenarioType, dto.affectedHubIds, new TimeSlot(start, end), dto.demandIncreasePct, dto.vehicleReductionPct, dto.failedChargerCount);
    const result = await this.simulation.runScenario(operator, scenario);
    return { result: simulationResultView(result), snapshot: snapshotView(this.simulation.getPendingSnapshot(operator)!) };
  }

  @Post('reset')
  @HttpCode(200)
  reset(@CurrentUser() operator: Operator) {
    const s = this.simulation.resetScenario(operator);
    return { snapshot: s ? snapshotView(s) : null };
  }

  @Post('apply')
  @HttpCode(200)
  apply(@CurrentUser() operator: Operator, @Body() dto: ApplyRecommendationsDto) {
    return { actions: this.simulation.applySelectedRecommendations(operator, dto.recommendationIds) };
  }

  @Post('close')
  @HttpCode(200)
  close(@CurrentUser() operator: Operator) {
    this.simulation.closeSimulation(operator);
    return { closed: true };
  }
}
