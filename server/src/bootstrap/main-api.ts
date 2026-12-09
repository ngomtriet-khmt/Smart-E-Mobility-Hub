import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { loadAppConfig } from '../common/config/app-config';
import { loadEnvFile } from '../common/config/env-file';
import { AppModule } from './app.module';

/** Điểm khởi chạy ehub-api-server (REST + WebSocket). Bản MVP chạy chung job tự động (mục 1.9). */
async function bootstrap(): Promise<void> {
  loadEnvFile();
  const config = loadAppConfig();
  const app = await NestFactory.create(AppModule, { logger: ['log', 'warn', 'error'] });
  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.corsOrigins.includes('*') ? true : config.corsOrigins, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
  await app.listen(config.port, '0.0.0.0');
  Logger.log(`e-SmartHub Server chạy tại http://localhost:${config.port}/api (IoT: ${config.iotMode}, What-if: ${config.simulationBaseUrl})`, 'Bootstrap');
}

void bootstrap();
