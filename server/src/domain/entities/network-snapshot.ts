import { HubSnapshot } from './hub-snapshot';

/** Bản sao trạng thái mạng lưới, tách biệt với hệ thống thật (UC17 bước 2). */
export class NetworkSnapshot {
  /** Composition: NetworkSnapshot ◆— HubSnapshot. */
  private hubSnapshots: HubSnapshot[];
  /** Bản gốc để "Đặt lại" (UC17 Alternative 1). */
  private readonly baselineHubSnapshots: HubSnapshot[];

  constructor(
    private readonly snapshotId: string,
    private readonly capturedAt: Date,
    hubSnapshots: HubSnapshot[],
  ) {
    if (hubSnapshots.length === 0) throw new Error('Snapshot cần ít nhất một Hub');
    this.baselineHubSnapshots = hubSnapshots.map((h) => new HubSnapshot(h));
    this.hubSnapshots = hubSnapshots;
  }

  getSnapshotId(): string {
    return this.snapshotId;
  }

  getCapturedAt(): Date {
    return this.capturedAt;
  }

  getHubSnapshots(): HubSnapshot[] {
    return [...this.hubSnapshots];
  }

  getBaselineHubSnapshots(): HubSnapshot[] {
    return [...this.baselineHubSnapshots];
  }

  findHubSnapshot(hubId: string): HubSnapshot | null {
    return this.hubSnapshots.find((h) => h.getHubId() === hubId) ?? null;
  }

  restoreBaseline(): void {
    this.hubSnapshots = this.baselineHubSnapshots.map((h) => new HubSnapshot(h));
  }
}
