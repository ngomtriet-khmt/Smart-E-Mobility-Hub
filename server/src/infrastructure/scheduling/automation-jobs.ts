import { Inject, Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Clock } from '../../common/util/clock';
import { MonitoringController } from '../../controller/monitoring.controller';
import { ChargingService } from '../../service/charging.service';
import type { IPushChannel } from '../../service/port';
import { ReservationService } from '../../service/reservation.service';
import { TelemetryService } from '../../service/telemetry.service';
import { PUSH_CHANNEL } from '../../service/tokens';
import { APP_CONFIG, AppConfig } from '../../common/config/app-config';

/**
 * Background Job Scheduler. Ở bản MVP các job chạy chung tiến trình với API server (mục 1.9);
 * khoảng thời gian lấy từ cấu hình (worker.yml ở bản phân tán).
 *  - AUTO-01: đồng bộ trạng thái thiết bị (kéo theo AUTO-03 qua observer)
 *  - AUTO-02: đề xuất lịch sạc định kỳ
 *  - AUTO-05: hủy đơn đặt trước quá hạn
 */
@Injectable()
export class AutomationJobs implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('AutomationJobs');
  private timers: NodeJS.Timeout[] = [];

  constructor(
    private readonly telemetryService: TelemetryService,
    private readonly monitoringController: MonitoringController,
    private readonly reservationService: ReservationService,
    private readonly chargingService: ChargingService,
    @Inject(PUSH_CHANNEL) private readonly push: IPushChannel,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.runJobsInApi) return;
    this.runTelemetrySync();
    this.runChargingProposal(true);
    this.timers.push(
      setInterval(() => this.runTelemetrySync(), this.config.telemetrySyncIntervalSeconds * 1000),
      setInterval(() => this.runExpiry(), this.config.expiryCheckIntervalSeconds * 1000),
      setInterval(() => this.runChargingProposal(false), this.config.chargingScheduleIntervalMinutes * 60_000),
      setInterval(() => this.chargingService.startDueChargingTasks(Clock.now()), 30_000),
      setInterval(() => this.monitoringController.recordUsageSample(), 5 * 60_000),
    );
    this.logger.log(
      `Job đã chạy: AUTO-01 mỗi ${this.config.telemetrySyncIntervalSeconds}s, AUTO-05 mỗi ${this.config.expiryCheckIntervalSeconds}s, AUTO-02 mỗi ${this.config.chargingScheduleIntervalMinutes} phút.`,
    );
  }

  onApplicationShutdown(): void {
    this.timers.forEach((t) => clearInterval(t));
    this.timers = [];
  }

  /** AUTO-01 + AUTO-03. */
  runTelemetrySync(): void {
    try {
      this.telemetryService.syncNetworkTelemetry();
      this.monitoringController.flush();
    } catch (err) {
      this.logger.error(`AUTO-01 lỗi: ${(err as Error).message}`);
    }
  }

  /** AUTO-05. */
  runExpiry(): void {
    const expired = this.reservationService.expireOverdueReservations(Clock.now());
    for (const r of expired) {
      this.push.publish('reservation:expired', { reservationId: r.getReservationId() }, { userId: r.getStudent().getUserId() });
    }
    if (expired.length) this.logger.log(`AUTO-05: ${expired.length} đơn đặt trước chuyển sang Hết hạn.`);
  }

  /** AUTO-02: không ghi đè lịch đang được người vận hành điều chỉnh. */
  runChargingProposal(force: boolean): void {
    if (force || this.chargingService.isProposedPristine()) this.chargingService.generateProposedSchedule();
  }
}
