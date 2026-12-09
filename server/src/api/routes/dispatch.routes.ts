import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { DomainError } from '../../common/exception/domain.error';
import { DispatchController } from '../../controller/dispatch.controller';
import { UserRole } from '../../domain/enums';
import { OverloadMonitorService } from '../../service/overload-monitor.service';
import { ConfirmTransferDto, ManualProposalDto, TransferReportDto } from '../dto/requests';
import { alertView, proposalView, staffView, transferView } from '../dto/views';
import { Roles } from '../security/decorators';

/** Router của DispatchController – UC15. */
@Roles(UserRole.OPERATOR)
@Controller('dispatch')
export class DispatchRoutes {
  constructor(
    private readonly dispatch: DispatchController,
    private readonly overload: OverloadMonitorService,
  ) {}

  @Get('overview')
  overview() {
    const all = this.dispatch.getAllTransferRequests();
    const alerts = this.overload.getDispatchableAlerts();
    const suggestion = alerts.length ? this.safeProposal(alerts[0].getAlertId()) : null;
    return {
      alerts: this.overload.getActiveAlerts().filter((a) => a.getType() === 'PARKING_NEAR_FULL' || a.getType() === 'VEHICLE_SHORTAGE').map(alertView),
      activeRequests: all.filter((r) => r.isPending()).map(transferView),
      history: all.filter((r) => !r.isPending()).map(transferView),
      suggestion: suggestion ? { alertId: alerts[0].getAlertId(), proposal: proposalView(suggestion) } : null,
      fieldStaff: this.dispatch.getAvailableFieldStaff().map(staffView),
    };
  }

  @Post('proposals/from-alert/:alertId')
  @HttpCode(200)
  fromAlert(@Param('alertId') alertId: string) {
    const proposal = this.dispatch.buildProposalFromAlert(alertId);
    if (!proposal) {
      throw new DomainError('NO_SURPLUS_HUB', 'Toàn mạng lưới không có Hub đủ xe để điều chuyển. Hãy chạy Mô phỏng What-if hoặc xem Lịch sạc.', 409);
    }
    return { alertId, proposal: proposalView(proposal) };
  }

  @Post('proposals/manual')
  @HttpCode(200)
  manual(@Body() dto: ManualProposalDto) {
    if (dto.selectedVehicleIds?.length) {
      return { proposal: proposalView(this.dispatch.modifyProposal(dto.sourceHubId, dto.targetHubId, dto.selectedVehicleIds), dto.selectedVehicleIds.length) };
    }
    const proposal = this.dispatch.buildManualProposal(dto.sourceHubId, dto.targetHubId);
    if (!proposal) throw new DomainError('NO_ELIGIBLE_VEHICLE', 'Hub nguồn không có xe Sẵn sàng đủ pin. Hãy chọn Hub nguồn khác.', 409);
    return { proposal: proposalView(proposal) };
  }

  @Post('transfers')
  @HttpCode(200)
  confirm(@Body() dto: ConfirmTransferDto) {
    const proposal = this.dispatch.buildManualProposal(dto.sourceHubId, dto.targetHubId);
    if (!proposal) throw new DomainError('NO_ELIGIBLE_VEHICLE', 'Hub nguồn không còn xe đủ điều kiện.', 409);
    const outcome = this.dispatch.confirmTransfer(proposal, dto.vehicleIds, dto.priority, dto.staffId, dto.relatedAlertId ?? null);
    return {
      request: outcome.request ? transferView(outcome.request) : null,
      removedVehicleIds: outcome.removedVehicleIds,
      replacementVehicleIds: outcome.replacementVehicleIds,
    };
  }

  @Get('transfers')
  list() {
    return this.dispatch.getAllTransferRequests().map(transferView);
  }

  @Get('transfers/:requestId')
  detail(@Param('requestId') requestId: string) {
    return transferView(this.dispatch.getTransferRequest(requestId));
  }

  @Post('transfers/:requestId/report')
  @HttpCode(200)
  report(@Param('requestId') requestId: string, @Body() dto: TransferReportDto) {
    this.dispatch.reportTransferCompletion(requestId, dto.success, dto.damagedVehicleIds ?? []);
    return transferView(this.dispatch.getTransferRequest(requestId));
  }

  private safeProposal(alertId: string) {
    try {
      return this.dispatch.buildProposalFromAlert(alertId);
    } catch {
      return null;
    }
  }
}
