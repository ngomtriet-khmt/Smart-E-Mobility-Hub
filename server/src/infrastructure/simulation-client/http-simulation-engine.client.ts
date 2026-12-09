import { DomainError } from '../../common/exception/domain.error';
import type { EngineHubInput, EngineOutput, EngineScenarioInput, ISimulationEngine } from '../../service/port';

/** Gọi What-if Simulation Engine (Python FastAPI) qua HTTP/REST – AD-7, AD-9. */
export class HttpSimulationEngineClient implements ISimulationEngine {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs = 8000,
  ) {}

  async evaluate(hubs: EngineHubInput[], scenario: EngineScenarioInput): Promise<EngineOutput> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(`${this.baseUrl}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hubs, scenario, utcOffsetMinutes: -new Date().getTimezoneOffset() }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new DomainError('SIMULATION_ENGINE_ERROR', `What-if engine trả lỗi ${res.status}: ${text.slice(0, 200)}`, 502);
      }
      return (await res.json()) as EngineOutput;
    } catch (err) {
      if (err instanceof DomainError) throw err;
      throw new DomainError(
        'SIMULATION_ENGINE_UNAVAILABLE',
        `Không kết nối được What-if Simulation Engine tại ${this.baseUrl}. Hãy chạy simulation-engine (Python) trước.`,
        503,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
