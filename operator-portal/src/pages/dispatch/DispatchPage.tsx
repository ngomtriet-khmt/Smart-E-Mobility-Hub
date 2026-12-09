import { formatDateTime, formatTime, type AlertView } from '@ehub/ui-common';
import { ArrowRight, Bike, CircleCheck, History, Lightbulb, Plus, SquareParking, TriangleAlert, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { operatorApi } from '../../api/operator-api';
import { Badge, Banner, Card, CardHead, Empty, Loading, StatCard } from '../../components/ui/primitives';
import { baseUI, useT } from '../../core/base-ui';
import { useAsync } from '../../core/use-async';
import { useRealtime } from '../../realtime/socket';
import { TransferWizard } from './TransferWizard';

/** W03 – Điều phối xe (UC15 bước 1–2: cảnh báo, gợi ý điều chuyển, danh sách yêu cầu). */
export function DispatchPage() {
  const t = useT();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const data = useAsync(() => operatorApi.dispatchOverview(), []);
  const overview = useAsync(() => operatorApi.overview(), []);
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [wizard, setWizard] = useState<{ open: boolean; alert: AlertView | null }>({ open: false, alert: null });

  useRealtime(['dispatch:update', 'alerts:update', 'network:update', 'demo:reset'], () => {
    void data.reload();
    void overview.reload();
  }, 3000);

  // Mở thẳng wizard khi bấm "Điều phối" từ Tổng quan (/dispatch?alert=...).
  useEffect(() => {
    const id = params.get('alert');
    if (!id || !data.data) return;
    const alert = data.data.alerts.find((a) => a.alertId === id) ?? null;
    if (alert) setWizard({ open: true, alert });
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.data]);

  if (!data.data || !overview.data) return <Loading />;
  const d = data.data;
  const o = overview.data;
  const shortage = d.alerts.filter((a) => a.type === 'VEHICLE_SHORTAGE').length;
  const full = d.alerts.filter((a) => a.type === 'PARKING_NEAR_FULL').length;
  const list = tab === 'active' ? d.activeRequests : d.history;
  const sg = d.suggestion;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('dsp.title')}</h1>
          <p className="page-desc">{t('dsp.desc')}</p>
        </div>
        <div className="spacer" />
        <button className="btn primary" onClick={() => setWizard({ open: true, alert: null })}>
          <Plus size={16} />
          {t('dsp.newRequest')}
        </button>
      </div>

      <div className="grid g3" style={{ marginBottom: 16 }}>
        <StatCard icon={<TriangleAlert size={18} />} iconBg="var(--danger-soft)" iconColor="var(--danger)" label={t('dsp.alertsCard')} value={d.alerts.length} foot={t('dsp.alertsFoot', { shortage, full })} footTone={d.alerts.length ? 'danger' : undefined} />
        <StatCard icon={<Bike size={18} />} iconBg="var(--success-soft)" iconColor="var(--success)" label={t('dsp.vehiclesCard')} value={o.totals.available} foot={t('dsp.vehiclesFoot', { hubs: o.totals.hubs, slots: o.totals.parkingCapacity, free: o.totals.freeParking })} />
        <StatCard
          icon={<Truck size={18} />}
          iconBg="var(--primary-soft)"
          iconColor="var(--primary)"
          label={t('dsp.requestsCard')}
          value={d.activeRequests.length}
          foot={d.activeRequests.length ? t('dsp.requestsFoot') : t('dsp.requestsNone')}
        />
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(320px, 1fr) minmax(0, 1.6fr)', alignItems: 'start', marginBottom: 16 }}>
        <Card>
          <CardHead title={t('dsp.opAlerts')} sub={t('dsp.opAlertsDesc', { n: d.alerts.length })} right={d.alerts.some((a) => a.status === 'OPEN') && <Badge tone="danger">{t('dsp.needsAction')}</Badge>} />
          <div className="col" style={{ padding: 14, gap: 10 }}>
            {d.alerts.length === 0 && <Empty icon={<CircleCheck size={24} />} title={t('dash.noAlerts')} />}
            {d.alerts.map((a) => (
              <div key={a.alertId} className="hl-box" style={{ borderLeft: `3px solid var(--${a.type === 'VEHICLE_SHORTAGE' ? 'danger' : 'warning'})` }}>
                <div className="row">
                  {a.type === 'PARKING_NEAR_FULL' ? <SquareParking size={16} color="var(--warning)" /> : <Bike size={16} color="var(--danger)" />}
                  <span className="bold small">{t(`alertType.${a.type}`)}</span>
                  <div className="spacer" />
                  <Badge tone={a.status === 'IN_PROGRESS' ? 'info' : a.status === 'ACKNOWLEDGED' ? 'neutral' : a.type === 'VEHICLE_SHORTAGE' ? 'danger' : 'warning'}>{t(`alertStatus.${a.status}`)}</Badge>
                </div>
                <div className="small" style={{ marginTop: 4 }}>
                  <b>{a.hub.name}</b> · {a.message}
                </div>
                <div className="row" style={{ marginTop: 8 }}>
                  <span className="tiny subtle mono">{formatTime(a.createdAt)}</span>
                  <div className="spacer" />
                  {a.status !== 'IN_PROGRESS' && (
                    <button className="btn sm primary" onClick={() => setWizard({ open: true, alert: a })}>
                      {t('dash.dispatch')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHead title={t('dsp.suggestion')} sub={t('dsp.suggestionDesc')} icon={<Lightbulb size={18} color="var(--warning)" />} right={sg && <Badge tone="info" plain>{t('dsp.systemRec')}</Badge>} />
          {sg ? (
            <div className="card-pad col" style={{ gap: 14 }}>
              <div className="grid" style={{ gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>
                <HubBox label={t('dsp.sourceHub')} name={sg.proposal.source.name} ready={sg.proposal.source.availableVehicles} free={sg.proposal.source.freeParkingSlots} cap={sg.proposal.source.totalCapacity} tag={sg.proposal.source.occupancyRate >= 90 ? t('dsp.nearFull') : t('dsp.normal')} tone={sg.proposal.source.occupancyRate >= 90 ? 'warning' : 'success'} />
                <div className="col" style={{ alignItems: 'center', gap: 4 }}>
                  <ArrowRight size={22} color="var(--primary)" />
                  <span className="badge b-info plain">{sg.proposal.recommendedCount}</span>
                </div>
                <HubBox label={t('dsp.targetHub')} name={sg.proposal.target.name} ready={sg.proposal.target.availableVehicles} free={sg.proposal.target.freeParkingSlots} cap={sg.proposal.target.totalCapacity} tag={sg.proposal.target.availabilityRate <= 10 ? t('dsp.shortage') : t('dsp.normal')} tone={sg.proposal.target.availabilityRate <= 10 ? 'danger' : 'success'} />
              </div>
              <Banner tone="info" icon={<Truck size={18} style={{ flexShrink: 0 }} />} title={t('dsp.moveLine', { n: sg.proposal.recommendedCount, src: sg.proposal.source.name, tgt: sg.proposal.target.name })}>
                {t('dsp.moveFoot', {
                  src: sg.proposal.source.name,
                  srcPct: Math.round(sg.proposal.projection.sourceOccupancyRate),
                  tgt: sg.proposal.target.name,
                  tgtPct: Math.round((sg.proposal.projection.targetAvailable / Math.max(1, sg.proposal.target.totalCapacity)) * 100),
                })}
              </Banner>
              <div className="row">
                <div className="spacer" />
                <button className="btn primary" onClick={() => setWizard({ open: true, alert: d.alerts.find((a) => a.alertId === sg.alertId) ?? null })}>
                  {t('dsp.createFromSuggestion')}
                </button>
              </div>
            </div>
          ) : (
            <div className="card-pad muted">{t('dsp.noSuggestion')}</div>
          )}
        </Card>
      </div>

      <Card>
        <CardHead
          title={t('dsp.requests')}
          sub={t('dsp.requestsDesc')}
          right={
            <div className="seg">
              <button className={tab === 'active' ? 'on' : ''} onClick={() => setTab('active')}>
                {t('dsp.active', { n: d.activeRequests.length })}
              </button>
              <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
                <History size={13} />
                {t('dsp.history')}
              </button>
            </div>
          }
        />
        {list.length === 0 ? (
          <Empty
            icon={<Truck size={24} />}
            title={t('dsp.noActive')}
            desc={t('dsp.noActiveDesc')}
          />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t('dsp.col.request')}</th>
                <th>{t('dsp.col.route')}</th>
                <th className="num">{t('dsp.col.count')}</th>
                <th>{t('common.priority')}</th>
                <th>{t('dsp.col.staff')}</th>
                <th>{t('dsp.col.result')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.requestId} className="clickable" onClick={() => navigate(`/dispatch/transfers/${r.requestId}`)}>
                  <td>
                    <div className="mono bold">{r.requestId}</div>
                    <div className="tiny subtle mono">{formatDateTime(r.createdAt)}</div>
                  </td>
                  <td>
                    {r.source.name} → {r.target.name}
                  </td>
                  <td className="num">
                    {r.status === 'PENDING' ? r.vehicleCount : `${r.movedVehicleIds.length}/${r.vehicleCount}`}
                  </td>
                  <td>
                    <Badge tone={r.priority === 'URGENT' ? 'danger' : 'info'}>{t(`priorityDispatch.${r.priority === 'URGENT' ? 'URGENT' : 'NORMAL'}`)}</Badge>
                  </td>
                  <td>{r.staff.fullName}</td>
                  <td>
                    <Badge tone={r.status === 'COMPLETED' ? 'success' : r.status === 'PENDING' ? 'info' : r.status === 'CANCELLED' ? 'neutral' : 'danger'}>{t(`transferStatus.${r.status}`)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="card-foot small">
          <Lightbulb size={15} color="var(--warning)" />
          <span className="bold">{t('dsp.tip')}</span>
          <span className="subtle">{t('dsp.tipDesc')}</span>
        </div>
      </Card>

      <TransferWizard
        open={wizard.open}
        alert={wizard.alert}
        hubs={o.hubs}
        staff={d.fieldStaff}
        onClose={() => setWizard({ open: false, alert: null })}
        onCreated={(id) => {
          setWizard({ open: false, alert: null });
          baseUI.showMessage(t('dsp.createdTitle'), 'success');
          navigate(`/dispatch/transfers/${id}?created=1`);
        }}
      />
    </>
  );
}

function HubBox({ label, name, ready, free, cap, tag, tone }: { label: string; name: string; ready: number; free: number; cap: number; tag: string; tone: 'warning' | 'danger' | 'success' }) {
  const t = useT();
  return (
    <div className="hl-box">
      <div className="tiny subtle bold" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
      <div className="row" style={{ marginTop: 4 }}>
        <span className="bold">{name}</span>
        <div className="spacer" />
        <Badge tone={tone}>{tag}</Badge>
      </div>
      <div className="row small" style={{ marginTop: 8, gap: 16 }}>
        <span>
          <span className="subtle">{t('dsp.ready')}</span> <b>{ready}</b>
        </span>
        <span>
          <span className="subtle">{t('dsp.freeCap')}</span> <b>{free}</b>/{cap}
        </span>
      </div>
    </div>
  );
}
