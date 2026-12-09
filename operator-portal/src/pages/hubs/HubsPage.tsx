import { formatTime, type HubDetailView, type SharedVehicleStatus } from '@ehub/ui-common';
import { Bike, Building2, PlugZap, SquareParking } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { operatorApi } from '../../api/operator-api';
import { Badge, Battery, Card, CardHead, Empty, Loading, Progress, loadTone, priorityTone, type Tone } from '../../components/ui/primitives';
import { useT } from '../../core/base-ui';
import { useAsync } from '../../core/use-async';
import { useRealtime } from '../../realtime/socket';

const vehicleTone: Record<SharedVehicleStatus, Tone> = {
  AVAILABLE: 'success',
  RESERVED: 'info',
  IN_USE: 'info',
  NEEDS_CHARGING: 'warning',
  CHARGING: 'warning',
  NEEDS_INSPECTION: 'danger',
  PENDING_TRANSFER: 'neutral',
};

/** UC12 – Theo dõi tài nguyên: danh sách Hub và chi tiết từng xe, chỗ đỗ, cổng sạc. */
export function HubsPage() {
  const t = useT();
  const navigate = useNavigate();
  const { hubId } = useParams();
  const overview = useAsync(() => operatorApi.overview(), []);
  const selected = hubId ?? overview.data?.hubs[0]?.hubId;
  const detail = useAsync(() => (selected ? operatorApi.hubDetail(selected) : Promise.resolve(null)), [selected]);
  const [filter, setFilter] = useState<SharedVehicleStatus | 'ALL'>('ALL');

  useRealtime(['network:update', 'demo:reset'], () => {
    void overview.reload();
    void detail.reload();
  }, 3000);

  if (!overview.data) return <Loading />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('hubs.title')}</h1>
          <p className="page-desc">{t('hubs.desc')}</p>
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '300px minmax(0, 1fr)', alignItems: 'start' }}>
        <Card>
          <div className="col" style={{ padding: 8, gap: 4 }}>
            {overview.data.hubs.map((h) => (
              <button
                key={h.hubId}
                className={`nav-item${h.hubId === selected ? ' active' : ''}`}
                onClick={() => navigate(`/hubs/${h.hubId}`)}
                style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 4 }}
              >
                <div className="row" style={{ width: '100%' }}>
                  <span className="bold" style={{ color: 'var(--text)' }}>{h.name}</span>
                  <div className="spacer" />
                  <Badge tone={loadTone(h.loadStatus, h.isOnline)}>{h.isOnline ? t(`load.${h.loadStatus}`) : t('common.offline')}</Badge>
                </div>
                <div className="tiny subtle">
                  {t('common.vehicles', { n: h.availableVehicles })} · {t('common.slots', { n: h.freeParkingSlots })} · {t('common.chargers', { n: h.freeChargingPoints })}
                </div>
              </button>
            ))}
          </div>
        </Card>
        {detail.data ? <HubDetail hub={detail.data} filter={filter} setFilter={setFilter} /> : <Loading />}
      </div>
    </>
  );
}

function HubDetail({ hub, filter, setFilter }: { hub: HubDetailView; filter: SharedVehicleStatus | 'ALL'; setFilter: (f: SharedVehicleStatus | 'ALL') => void }) {
  const t = useT();
  const vehicles = hub.vehicles.filter((v) => filter === 'ALL' || v.status === filter);
  const occupancy = Math.round(hub.occupancyRate);
  return (
    <div className="col" style={{ gap: 16 }}>
      <Card className="card-pad">
        <div className="row">
          <span className="stat-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
            <Building2 size={18} />
          </span>
          <div>
            <div className="bold" style={{ fontSize: 18 }}>{hub.name}</div>
            <div className="small subtle">
              <span className="mono">{hub.hubId}</span> · {hub.locationName} · {t('common.updatedAt', { time: formatTime(hub.lastUpdatedAt, true) })}
            </div>
          </div>
          <div className="spacer" />
          {!hub.isOnline ? <Badge tone="neutral">{t('common.offline')}</Badge> : hub.isStale ? <Badge tone="warning">{t('common.staleData')}</Badge> : <Badge tone={loadTone(hub.loadStatus)}>{t(`load.${hub.loadStatus}`)}</Badge>}
        </div>
        <div className="grid g4" style={{ marginTop: 16 }}>
          <Metric icon={<Bike size={16} />} label={t('dash.col.vehicles')} value={`${hub.availableVehicles}`} sub={`${t('vehicleType.E_BIKE')} ${hub.availableEBikes} · ${t('vehicleType.E_MOTORBIKE')} ${hub.availableEMotorbikes}`} />
          <Metric icon={<SquareParking size={16} />} label={t('dash.col.slots')} value={`${hub.freeParkingSlots}/${hub.totalCapacity}`} sub={`${t('hubs.occupancy')} ${occupancy}%`} bar={occupancy} />
          <Metric icon={<PlugZap size={16} />} label={t('dash.col.chargers')} value={`${hub.freeChargingPoints}/${hub.totalChargingPoints}`} sub={`${t('pointStatus.CHARGING')} ${hub.chargingInUse} · ${t('pointStatus.FAULTY')} ${hub.faultyChargingPoints}`} />
          <Metric icon={<Bike size={16} />} label={t('hubs.queue')} value={`${hub.chargingQueue.length}`} sub={`${t('vehicleStatus.NEEDS_CHARGING')} ${hub.vehiclesByStatus.NEEDS_CHARGING}`} />
        </div>
      </Card>

      <Card>
        <CardHead
          title={t('hubs.vehicles')}
          sub={`${hub.vehicles.length}`}
          right={
            <select className="select" style={{ width: 200, height: 34 }} value={filter} onChange={(e) => setFilter(e.target.value as SharedVehicleStatus | 'ALL')}>
              <option value="ALL">{t('hubs.filterAll')}</option>
              {(Object.keys(vehicleTone) as SharedVehicleStatus[]).map((s) => (
                <option key={s} value={s}>
                  {t(`vehicleStatus.${s}`)} ({hub.vehiclesByStatus[s] ?? 0})
                </option>
              ))}
            </select>
          }
        />
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          {vehicles.length === 0 ? (
            <Empty icon={<Bike size={24} />} title={t('common.none')} />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t('hubs.col.vehicle')}</th>
                  <th>{t('hubs.col.type')}</th>
                  <th>{t('hubs.col.battery')}</th>
                  <th className="num">{t('hubs.col.range')}</th>
                  <th>{t('hubs.col.status')}</th>
                  <th>{t('hubs.col.telemetry')}</th>
                </tr>
              </thead>
              <tbody>
                {vehicles.map((v) => (
                  <tr key={v.vehicleId}>
                    <td className="mono bold">{v.vehicleId}</td>
                    <td>{t(`vehicleType.${v.vehicleType}`)}</td>
                    <td>
                      <Battery level={v.batteryLevel} />
                    </td>
                    <td className="num">{v.estimatedRangeKm} km</td>
                    <td>
                      <Badge tone={vehicleTone[v.status]}>{t(`vehicleStatus.${v.status}`)}</Badge>
                    </td>
                    <td className="mono small subtle">{formatTime(v.lastTelemetryAt, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <div className="grid g2">
        <Card>
          <CardHead title={t('hubs.points')} sub={`${hub.chargingPoints.length}`} />
          <table className="table">
            <tbody>
              {hub.chargingPoints.map((p) => (
                <tr key={p.pointId}>
                  <td className="mono bold">{p.pointCode}</td>
                  <td className="small subtle">{p.powerKw} kW</td>
                  <td className="mono small">{p.vehicleId ?? '—'}</td>
                  <td>
                    <Badge tone={p.status === 'FREE' ? 'success' : p.status === 'FAULTY' ? 'danger' : p.status === 'CHARGING' ? 'warning' : 'info'}>{t(`pointStatus.${p.status}`)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <CardHead title={t('hubs.queue')} sub={`${hub.chargingQueue.length}`} />
          {hub.chargingQueue.length === 0 ? (
            <div className="card-pad muted small">{t('hubs.queueEmpty')}</div>
          ) : (
            <table className="table">
              <tbody>
                {hub.chargingQueue.map((q) => (
                  <tr key={q.vehicleId}>
                    <td className="mono bold">{q.vehicleId}</td>
                    <td>
                      <Battery level={q.batteryLevel} />
                    </td>
                    <td>
                      <Badge tone={priorityTone(q.priority)}>{t(`priority.${q.priority}`)}</Badge>
                    </td>
                    <td className="mono small subtle">{formatTime(q.enqueuedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="divider" style={{ margin: 0 }} />
          <div className="card-pad">
            <div className="bold small" style={{ marginBottom: 8 }}>{t('hubs.slots')}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(30px, 1fr))', gap: 4 }}>
              {hub.parkingSlots.map((s) => (
                <div
                  key={s.slotId}
                  title={`${s.slotCode} · ${t(`slotStatus.${s.status}`)}${s.vehicleId ? ' · ' + s.vehicleId : ''}`}
                  style={{
                    height: 22,
                    borderRadius: 5,
                    background: s.status === 'FREE' ? 'var(--success-soft)' : s.status === 'OCCUPIED' ? 'var(--primary)' : s.status === 'RESERVED' ? 'var(--warning)' : 'var(--neutral-soft)',
                    border: '1px solid var(--border)',
                  }}
                />
              ))}
            </div>
            <div className="row tiny subtle wrap" style={{ marginTop: 8, gap: 12 }}>
              {(['FREE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE'] as const).map((s) => (
                <span key={s} className="row" style={{ gap: 4 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 3, background: s === 'FREE' ? 'var(--success-soft)' : s === 'OCCUPIED' ? 'var(--primary)' : s === 'RESERVED' ? 'var(--warning)' : 'var(--neutral-soft)', border: '1px solid var(--border)' }} />
                  {t(`slotStatus.${s}`)}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Metric({ icon, label, value, sub, bar }: { icon: React.ReactNode; label: string; value: string; sub: string; bar?: number }) {
  return (
    <div className="hl-box">
      <div className="row small muted">
        {icon}
        {label}
      </div>
      <div className="bold" style={{ fontSize: 22, margin: '4px 0' }}>{value}</div>
      {bar !== undefined && <Progress value={bar} color={bar >= 90 ? 'var(--warning)' : undefined} />}
      <div className="tiny subtle" style={{ marginTop: 4 }}>{sub}</div>
    </div>
  );
}
