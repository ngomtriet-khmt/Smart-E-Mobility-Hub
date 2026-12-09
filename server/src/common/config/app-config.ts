/**
 * Cấu hình triển khai (deployment specification). Các ngưỡng nghiệp vụ nằm ở SystemConfig;
 * ở đây chỉ có tham số hạ tầng, đọc từ biến môi trường hoặc file .env (xem .env.example).
 */
export const APP_CONFIG = Symbol('AppConfig');

export interface AppConfig {
  port: number;
  corsOrigins: string[];
  iotMode: 'simulated' | 'real';
  iotEndpointUrl: string;
  iotCommandTimeoutMs: number;
  simulationBaseUrl: string;
  runJobsInApi: boolean;
  telemetrySyncIntervalSeconds: number;
  expiryCheckIntervalSeconds: number;
  chargingScheduleIntervalMinutes: number;
  tokenTtlMinutes: number;
}

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: num(env.PORT, 3000),
    corsOrigins: (env.CORS_ORIGINS ?? '*').split(',').map((s) => s.trim()),
    iotMode: env.IOT_MODE === 'real' ? 'real' : 'simulated',
    iotEndpointUrl: env.IOT_BROKER_URL ?? 'mqtts://broker:8883',
    iotCommandTimeoutMs: num(env.IOT_COMMAND_TIMEOUT_MS, 10000),
    simulationBaseUrl: env.SIMULATION_BASE_URL ?? 'http://localhost:8000',
    runJobsInApi: env.RUN_JOBS_IN_API !== 'false',
    telemetrySyncIntervalSeconds: num(env.TELEMETRY_SYNC_INTERVAL_SECONDS, 2),
    expiryCheckIntervalSeconds: num(env.EXPIRY_CHECK_INTERVAL_SECONDS, 30),
    chargingScheduleIntervalMinutes: num(env.CHARGING_SCHEDULE_INTERVAL_MINUTES, 15),
    tokenTtlMinutes: num(env.AUTH_TOKEN_TTL_MINUTES, 12 * 60),
  };
}
