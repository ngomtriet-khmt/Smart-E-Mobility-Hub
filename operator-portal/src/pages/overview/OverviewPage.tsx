import { formatTime, type AlertView, type IncidentView } from '@ehub/ui-common';
import { Activity, Bike, CircleAlert, CircleCheck, PlugZap, RadioTower, RefreshCw, SquareParking, TriangleAlert, WifiOff, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { operatorApi } from '../../api/operator-api';
import { UsageChart } from '../../components/charts/UsageChart';
import { Badge, Banner, Card, CardHead, Empty, Loading, StatCard, loadTone, priorityTone, type Tone } from '../../components/ui/primitives';
import { useT } from '../../core/base-ui';
import { useAction, useAsync } from '../../core/use-async';
import { useRealtime } from '../../realtime/socket';
import { MonitoringScreenState, nextMonitoringState } from '../../state/monitoring-screen-state';

const alertTone = (a: AlertView): Tone => (a.type === 'VEHICLE_SHORTAGE' || a.type === 'IOT_DISCONNECTED' ? 'danger' : 'warning');

/** W02 – Tổng quan mạng lưới (UC11 Giám sát, UC12 Theo dõi tài nguyên, UC13 Cảnh báo quá tải). */
export function OverviewPage() {
  const t = useT();
  const navigate = useNavigate();
  const overview = useAsync(() => operatorApi.overview(), []);
  const usage = useAsync(() => operatorApi.usage24h(), []);
  const { busy, run } = useAction();

  useRealtime(['network:update', 'alerts:update', 'incidents:update', 'demo:reset'], () => void overview.reload(), 2000);
  useRealtime(['network:update'], () => void usage.reload(), 60_000);

  if (!overview.data) return <Loading />;
  const o = overview.data;
  const state = nextMonitoringState(o.iotConnected);
  const tt = o.totals;
  const readyPct = Math.round((tt.available / Math.max(1, tt.fleet)) * 100);
  const offline = tt.hubs - tt.onlineHubs;

  const refresh = () =>
    run(async () => {
      await operatorApi.refreshNetwork();
      await overview.reload();
    });

  const ack = (a: AlertView) =>
    run(async () => {
      await operatorApi.acknowledgeAlert(a.alertId);
      await overview.reload();
    });

  const sum = (k: 'availableVehicles' | 'freeParkingSlots' | 'freeChargingPoints' | 'totalCapacity' | 'totalChargingPoints') => o.hubs.reduce((s, h) => s + h[k], 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('dash.title')}</h1>
          <p className="page-desc">{t('dash.desc')}</p>
        </div>
        <div className="spacer" />
        <span className="small subtle mono">{t('common.updatedAt', { time: formatTime(o.lastSyncAt, true) })}</span>
        <button className="btn" onClick={refresh} disabled={busy}>
          <RefreshCw size={16} className={busy ? 'spin' : ''} />
          {t('common.refresh')}
        </button>
      </div>

      {state === MonitoringScreenState.IOT_DISCONNECTED && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="danger" icon={<WifiOff size={18} style={{ flexShrink: 0 }} />} title={t('op.conn.lost')} action={<button className="btn sm" onClick={refresh}>{t('common.retry')}</button>}>
            {t('dash.lostBanner', { time: formatTime(o.lastSyncAt, true) })}
          </Banner>
        </div>
      )}

      <div className="grid g3" style={{ marginBottom: 16 }}>
        <StatCard
          icon={<RadioTower size={18} />}
          iconBg="var(--primary-soft)"
          iconColor="var(--primary)"
          label={t('dash.hubsOnline')}
          value={tt.onlineHubs}
          unit={`/ ${tt.hubs}`}
          right={<Badge tone={offline ? 'danger' : 'success'}>{offline ? t('dash.someOffline', { n: offline }) : t('dash.allOnline')}</Badge>}
          foot={t('dash.hubsFoot', { offline, alerts: o.alerts.length + o.incidents.length })}
        />
        <StatCard
          icon={<Bike size={18} />}
          iconBg="var(--success-soft)"
          iconColor="var(--success)"
          label={t('dash.vehiclesReady')}
          value={tt.available}
          unit={`/ ${tt.fleet}`}
          right={<Badge tone="success" plain>{readyPct}%</Badge>}
          foot={t('dash.fleetFoot', { inUse: tt.inUse, charging: tt.charging, needs: tt.needsCharging, insp: tt.needsInspection })}
        />
        <StatCard
          icon={<PlugZap size={18} />}
          iconBg="var(--warning-soft)"
          iconColor="var(--warning)"
          label={t('dash.freeChargers')}
          value={tt.freeChargers}
          unit={`/ ${tt.chargers}`}
          foot={t('dash.chargersFoot', { inUse: tt.chargingInUse, faulty: tt.faultyChargers })}
        />
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.75fr) minmax(340px, 1fr)', marginBottom: 16, alignItems: 'start' }}>
        <Card>
          <CardHead title={t('dash.hubTable')} sub={t('dash.hubTableDesc', { hubs: tt.hubs, slots: tt.parkingCapacity, fleet: tt.fleet })} />
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('dash.col.name')}</th>
                  <th className="num">{t('dash.col.vehicles')}</th>
                  <th className="num">{t('dash.col.slots')}</th>
                  <th className="num">{t('dash.col.chargers')}</th>
                  <th>{t('dash.col.status')}</th>
                </tr>
              </thead>
              <tbody>
                {o.hubs.map((h) => (
                  <tr key={h.hubId} className="clickable" onClick={() => navigate(`/hubs/${h.hubId}`)} style={!h.isOnline ? { opacity: 0.75 } : undefined}>
                    <td>
                      <div className="bold">{h.name}</div>
                      <div className="tiny subtle">
                        <span className="mono">{h.hubId}</span> · {h.locationName}
                      </div>
                    </td>
                    <td className="num">
                      <span className={h.availabilityRate <= o.thresholds.vehicleShortage ? 'bold' : ''} style={h.availabilityRate <= o.thresholds.vehicleShortage ? { color: 'var(--danger-text)' } : undefined}>
                        {h.availableVehicles}
                      </span>
                    </td>
                    <td className="num">
                      <span style={h.occupancyRate >= o.thresholds.parkingOverload ? { color: 'var(--warning-text)', fontWeight: 600 } : undefined}>
                        {h.freeParkingSlots}
                      </span>
                      <span className="subtle">/{h.totalCapacity}</span>
                    </td>
                    <td className="num">
                      {h.freeChargingPoints}
                      <span className="subtle">/{h.totalChargingPoints}</span>
                    </td>
                    <td>
                      {!h.isOnline ? (
                        <Badge tone="neutral">{t('common.offline')}</Badge>
                      ) : h.isStale ? (
                        <Badge tone="warning">{t('dash.staleHub')}</Badge>
                      ) : (
                        <Badge tone={loadTone(h.loadStatus)}>{t(`load.${h.loadStatus}`)}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{t('dash.total', { n: tt.hubs })}</td>
                  <td className="num">{sum('availableVehicles')}</td>
                  <td className="num">
                    {sum('freeParkingSlots')}
                    <span className="subtle">/{sum('totalCapacity')}</span>
                  </td>
                  <td className="num">
                    {sum('freeChargingPoints')}
                    <span className="subtle">/{sum('totalChargingPoints')}</span>
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <Card>
          <CardHead title={t('dash.alerts')} sub={t('dash.alertsDesc', { alerts: o.alerts.length, incidents: o.incidents.length })} icon={<CircleAlert size={18} color="var(--danger)" />} />
          <div className="col" style={{ padding: 14, gap: 10, maxHeight: 640, overflowY: 'auto' }}>
            {o.alerts.length === 0 && o.incidents.length === 0 && <Empty icon={<CircleCheck size={24} />} title={t('dash.noAlerts')} />}
            {o.alerts.map((a) => (
              <AlertItem key={a.alertId} alert={a} onAck={() => ack(a)} onDispatch={() => navigate(`/dispatch?alert=${a.alertId}`)} busy={busy} />
            ))}
            {o.incidents.map((i) => (
              <IncidentItem key={i.incidentId} incident={i} onHandle={() => navigate(`/incidents/${i.incidentId}`)} />
            ))}
          </div>
          <div className="card-foot tiny subtle">{t('dash.alertsNote')}</div>
        </Card>
      </div>

      <Card>
        <CardHead title={t('dash.usage')} sub={t('dash.usageDesc')} icon={<Activity size={18} color="var(--primary)" />} />
        <div className="card-pad">{usage.data && <UsageChart samples={usage.data} labelA={t('dash.inUseSeries')} labelB={t('dash.parkingSeries')} />}</div>
      </Card>
    </>
  );
}

function AlertItem({ alert, onAck, onDispatch, busy }: { alert: AlertView; onAck: () => void; onDispatch: () => void; busy: boolean }) {
  const t = useT();
  const tone = alertTone(alert);
  const dispatchable = alert.type === 'PARKING_NEAR_FULL' || alert.type === 'VEHICLE_SHORTAGE';
  return (
    <div className="hl-box" style={{ borderLeft: `3px solid var(--${tone})` }}>
      <div className="row">
        {alert.type === 'IOT_DISCONNECTED' ? <WifiOff size={16} color="var(--danger)" /> : alert.type === 'PARKING_NEAR_FULL' ? <SquareParking size={16} color="var(--warning)" /> : <TriangleAlert size={16} color="var(--danger)" />}
        <span className="bold small">{t(`alertType.${alert.type}`)}</span>
        <div className="spacer" />
        <Badge tone={alert.status === 'OPEN' ? tone : alert.status === 'IN_PROGRESS' ? 'info' : 'neutral'}>{t(`alertStatus.${alert.status}`)}</Badge>
      </div>
      <div className="small" style={{ marginTop: 4 }}>
        <b>{alert.hub.name}</b> · {alert.message}
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <span className="tiny subtle mono">{formatTime(alert.createdAt)}</span>
        <div className="spacer" />
        {alert.status === 'OPEN' && (
          <button className="btn sm" onClick={onAck} disabled={busy}>
            {t('dash.acknowledge')}
          </button>
        )}
        {dispatchable && alert.status !== 'IN_PROGRESS' && (
          <button className="btn sm primary" onClick={onDispatch}>
            {t('dash.dispatch')}
          </button>
        )}
      </div>
    </div>
  );
}

function IncidentItem({ incident, onHandle }: { incident: IncidentView; onHandle: () => void }) {
  const t = useT();
  return (
    <div className="hl-box" style={{ borderLeft: `3px solid var(--${priorityTone(incident.priority) === 'neutral' ? 'border-strong' : priorityTone(incident.priority) === 'info' ? 'primary' : priorityTone(incident.priority)})` }}>
      <div className="row">
        <Wrench size={16} color="var(--text-muted)" />
        <span className="bold small">{t(`fault.${incident.faultType}`)}</span>
        <span className="mono tiny subtle">{incident.incidentId}</span>
        <div className="spacer" />
        <Badge tone={incident.status === 'OPEN' ? 'danger' : 'info'}>{t(`incidentStatus.${incident.status}`)}</Badge>
      </div>
      <div className="small" style={{ marginTop: 4 }}>
        <b>{incident.hub?.name}</b> · <span className="mono">{incident.resourceId}</span> — {incident.description}
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <span className="tiny subtle mono">{formatTime(incident.createdAt)}</span>
        <div className="spacer" />
        <button className="btn sm primary" onClick={onHandle}>
          {t('dash.handle')}
        </button>
      </div>
    </div>
  );
}
