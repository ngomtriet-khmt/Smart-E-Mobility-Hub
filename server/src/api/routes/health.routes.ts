import { Controller, Get } from '@nestjs/common';
import { Public } from '../security/decorators';

/**
 * Kiểm tra sức khỏe server. Không cần đăng nhập.
 * Render dùng route này làm healthCheckPath, cron-job.org gọi định kỳ để server không ngủ.
 */
@Controller('health')
export class HealthRoutes {
  private readonly startedAt = Date.now();

  @Public()
  @Get()
  check() {
    return {
      status: 'ok',
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
      time: new Date().toISOString(),
    };
  }
}
