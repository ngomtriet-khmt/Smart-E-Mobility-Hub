import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { DomainError } from '../../common/exception/domain.error';
import { DispatchController } from '../../controller/dispatch.controller';
import { MonitoringController } from '../../controller/monitoring.controller';
import { SimulationController } from '../../controller/simulation.controller';
import { GeoPoint } from '../../domain/valueobjects';
import { SimulatedIoTGateway } from '../../infrastructure/iot/simulated-iot-gateway';
import { SeedLoader } from '../../infrastructure/persistence/seed.loader';
import { ChargingService } from '../../service/charging.service';
import { HubService } from '../../service/hub.service';
import type { IIoTGateway, IPushChannel } from '../../service';
import { NotificationService } from '../../service/notification.service';
import { RentalService } from '../../service/rental.service';
import { IOT_GATEWAY, PUSH_CHANNEL } from '../../service/tokens';
import { VehicleService } from '../../service/vehicle.service';
import { DeviceFaultDto, ToggleDto, VehicleLocationDto } from '../dto/requests';

/**
 * Công cụ điều khiển bộ giả lập cho buổi demo (không thuộc use-case nào).
 * Cho phép tiêm lỗi thiết bị, đặt vị trí xe, mô phỏng lỗi lưu lịch và nạp lại dữ liệu mẫu,
 * để trình diễn các luồng ngoại lệ của UC07, UC08, UC11, UC14, UC15, UC16.
 */
@Controller('demo')
export class DemoRoutes {
  /** Chỗ đỗ đã bị lấp bởi công cụ demo, theo Hub. */
  private demoFilledSlots = new Map<string, string[]>();

  constructor(
    @Inject(IOT_GATEWAY) private readonly iot: IIoTGateway,
    private readonly seedLoader: SeedLoader,
    private readonly chargingService: ChargingService,
    private readonly rentalService: RentalService,
    private readonly notificationService: NotificationService,
    private readonly dispatchController: DispatchController,
    private readonly simulationController: SimulationController,
    private readonly monitoringController: MonitoringController,
    private readonly hubService: HubService,
    private readonly vehicleService: VehicleService,
    @Inject(PUSH_CHANNEL) private readonly push: IPushChannel,
  ) {}

  private get simulator(): SimulatedIoTGateway {
    if (!(this.iot instanceof SimulatedIoTGateway)) throw new DomainError('DEMO_DISABLED', 'Công cụ demo chỉ dùng với bộ giả lập IoT.', 400);
    return this.iot;
  }

  @Get('state')
  state() {
    return {
      iot: this.simulator.getState(),
      chargingSaveFailure: this.chargingService.isSaveFailureSimulated(),
      filledHubs: [...this.demoFilledSlots.keys()],
    };
  }

  @Post('iot/fault')
  @HttpCode(200)
  fault(@Body() dto: DeviceFaultDto) {
    if (dto.failNext !== undefined) this.simulator.failNext(dto.deviceId, dto.failNext);
    else this.simulator.injectDeviceFault(dto.deviceId);
    return this.state();
  }

  @Delete('iot/fault/:deviceId')
  clearFault(@Param('deviceId') deviceId: string) {
    this.simulator.clearDeviceFault(deviceId);
    return this.state();
  }

  @Post('iot/disconnected')
  @HttpCode(200)
  disconnected(@Body() dto: ToggleDto) {
    this.simulator.setDisconnected(dto.enabled);
    return this.state();
  }

  @Post('iot/paused')
  @HttpCode(200)
  paused(@Body() dto: ToggleDto) {
    this.simulator.setPaused(dto.enabled);
    return this.state();
  }

  /** Trạng thái giả lập của một xe (lỗi đang bật, vị trí đang đặt), đọc từ server chứ không lưu trên điện thoại. */
  @Get('vehicle/:vehicleId')
  vehicleState(@Param('vehicleId') vehicleId: string) {
    const vehicle = this.vehicleService.findById(vehicleId);
    if (!vehicle) throw new DomainError('NOT_FOUND', 'Không tìm thấy xe.', 404);
    const s = this.simulator.getVehicleSimState(vehicleId, vehicle.getSmartLockId());
    let location: { mode: 'HUB' | 'OUTSIDE'; hubId?: string; hubName?: string } | null = null;
    if (s.locationOverride) {
      const hub = this.hubService.findHubContainingPoint(s.locationOverride);
      location = hub ? { mode: 'HUB', hubId: hub.getHubId(), hubName: hub.getName() } : { mode: 'OUTSIDE' };
    }
    const { locationOverride: _omit, ...rest } = s;
    return { ...rest, location, filledHubs: [...this.demoFilledSlots.keys()] };
  }

  /** Đưa xe về bình thường: bỏ vị trí giả lập, gỡ lỗi mất tín hiệu và lỗi khóa. */
  @Post('vehicle/:vehicleId/normal')
  @HttpCode(200)
  vehicleNormal(@Param('vehicleId') vehicleId: string) {
    const vehicle = this.vehicleService.findById(vehicleId);
    if (!vehicle) throw new DomainError('NOT_FOUND', 'Không tìm thấy xe.', 404);
    this.simulator.resetVehicle(vehicleId, vehicle.getSmartLockId());
    return this.vehicleState(vehicleId);
  }

  /** Đặt vị trí xe đang thuê: tại một Hub, ngoài phạm vi mọi Hub, hoặc bỏ đặt. */
  @Post('vehicle-location')
  @HttpCode(200)
  vehicleLocation(@Body() dto: VehicleLocationDto) {
    if (!this.vehicleService.findById(dto.vehicleId)) throw new DomainError('NOT_FOUND', 'Không tìm thấy xe.', 404);
    if (dto.mode === 'CLEAR') this.simulator.setVehicleLocation(dto.vehicleId, null);
    else if (dto.mode === 'OUTSIDE') this.simulator.setVehicleLocation(dto.vehicleId, new GeoPoint(10.8655, 106.7905));
    else {
      const hub = dto.hubId ? this.hubService.getHubById(dto.hubId) : null;
      if (!hub) throw new DomainError('NOT_FOUND', 'Không tìm thấy Hub.', 404);
      this.simulator.setVehicleLocation(dto.vehicleId, hub.getCoordinates());
    }
    return this.state();
  }

  /** Mô phỏng kỹ thuật viên đã đưa xe tới Hub đích (để IoT xác nhận vị trí ở UC15 Alt 5). */
  @Post('transfer-arrival/:requestId')
  @HttpCode(200)
  transferArrival(@Param('requestId') requestId: string, @Body() body: { exceptVehicleIds?: string[] }) {
    const request = this.dispatchController.getTransferRequest(requestId);
    for (const v of request.getVehicles()) {
      if (body?.exceptVehicleIds?.includes(v.getVehicleId())) continue;
      this.simulator.setVehicleLocation(v.getVehicleId(), request.getTargetHub().getCoordinates());
    }
    return this.state();
  }

  /**
   * Lấp đầy hoặc giải phóng toàn bộ chỗ trống của một Hub (mô phỏng xe cá nhân đỗ kín),
   * dùng để demo UC05 "Hub hết chỗ" và UC08 Exception 3 "Hub đã đầy".
   */
  @Post('hub-fill/:hubId')
  @HttpCode(200)
  fillHub(@Param('hubId') hubId: string, @Body() dto: ToggleDto) {
    const hub = this.hubService.getHubById(hubId);
    if (!hub) throw new DomainError('NOT_FOUND', 'Không tìm thấy Hub.', 404);
    const reserved = this.demoFilledSlots.get(hubId) ?? [];
    if (dto.enabled) {
      for (let slot = hub.reserveParkingSlot(); slot; slot = hub.reserveParkingSlot()) reserved.push(slot.getSlotId());
      this.demoFilledSlots.set(hubId, reserved);
    } else {
      reserved.forEach((id) => hub.releaseParkingSlot(id));
      this.demoFilledSlots.delete(hubId);
    }
    this.monitoringController.refreshNetworkState();
    return this.state();
  }

  @Post('charging/save-failure')
  @HttpCode(200)
  saveFailure(@Body() dto: ToggleDto) {
    this.chargingService.setSaveFailureSimulation(dto.enabled);
    return this.state();
  }

  /** Nạp lại seed-data.json và xóa trạng thái phiên của các service. */
  @Post('reset')
  @HttpCode(200)
  reset() {
    this.simulator.reset();
    this.demoFilledSlots.clear();
    this.seedLoader.load();
    this.chargingService.reset();
    this.rentalService.reset();
    this.notificationService.clear();
    this.dispatchController.reset();
    this.simulationController.reset();
    this.monitoringController.resetHistory();
    this.monitoringController.refreshNetworkState();
    this.chargingService.generateProposedSchedule();
    this.push.publish('demo:reset', { at: new Date() }, 'all');
    return this.state();
  }
}
