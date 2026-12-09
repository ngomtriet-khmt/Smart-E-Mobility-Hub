import { ApiError, formatDateTime, formatTime, type IncidentFaultType, type PriorityLevel } from '@ehub/ui-common';
import { ArrowLeft, CircleCheck, History, Info, RefreshCw, ShieldCheck, TriangleAlert, Wifi, Wrench, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { operatorApi } from '../../api/operator-api';
import { Badge, Banner, Card, CardHead, Loading, Modal, Spinner, priorityTone } from '../../components/ui/primitives';
import { baseUI, useT } from '../../core/base-ui';
import { useAction, useAsync } from '../../core/use-async';
import { useRealtime } from '../../realtime/socket';

const FAULTS: IncidentFaultType[] = ['VEHICLE_DAMAGE', 'CHARGER_FAILURE', 'LOCK_UNLOCK_FAILURE', 'IOT_CONNECTION_LOSS'];
const PRIORITIES: PriorityLevel[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];
const PLANS = ['inc.planIsolate', 'inc.planInspect', 'inc.planVendor'];

type Outcome =
  | { kind: 'processed'; affected: boolean; alternatives: string[]; priority: PriorityLevel; inUse?: boolean }
  | { kind: 'closed' }
  | { kind: 'cancelled' }
  | { kind: 'alreadyHandled' }
  | null;

/** W27–W40 – Chi tiết, phân loại và xử lý sự cố (UC14 bước 3–9, Alt 3, Alt 4, Exception 2, 3). */
export function IncidentDetailPage() {
  const t = useT();
  const navigate = useNavigate();
  const { incidentId = '' } = useParams();
  const detail = useAsync(() => operatorApi.incident(incidentId), [incidentId]);
  const staff = useAsync(() => operatorApi.fieldStaff(), []);
  const overview = useAsync(() => operatorApi.overview(), []);
  const { busy, run } = useAction();

  const [faultType, setFaultType] = useState<IncidentFaultType>('VEHICLE_DAMAGE');
  const [priority, setPriority] = useState<PriorityLevel>('HIGH');
  const [plan, setPlan] = useState(PLANS[0]);
  const [staffId, setStaffId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [closing, setClosing] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [iotCheck, setIotCheck] = useState<'idle' | 'checking' | 'restored' | 'lost'>('idle');

  useRealtime(['incidents:update'], () => void detail.reload(), 1500);

  useEffect(() => {
    if (detail.data) {
      setFaultType(detail.data.faultType);
      setPriority(detail.data.priority);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data?.incidentId]);

  if (detail.error) {
    return (
      <Banner tone="danger" title={baseUI.describeError(detail.error)}>
        <button className="btn sm" onClick={() => navigate('/incidents')}>{t('inc.backToList')}</button>
      </Banner>
    );
  }
  if (!detail.data) return <Loading />;
  const i = detail.data;
  const hubName = i.hub?.name ?? '—';
  const isIoT = i.faultType === 'IOT_CONNECTION_LOSS';
  const alreadyInspect = i.resourceType === 'SHARED_VEHICLE' && i.resourceStatus === 'NEEDS_INSPECTION';
  // Xe đang trong chuyến đi: không cô lập ngay, chỉ đánh dấu Cần kiểm tra khi xe được trả về Hub.
  const inUse = i.resourceType === 'SHARED_VEHICLE' && i.resourceStatus === 'IN_USE';
  const staffName = staff.data?.find((s) => s.staffId === staffId)?.fullName;
  const hubNameOf = (id: string) => overview.data?.hubs.find((h) => h.hubId === id)?.name ?? id;

  const retryIoT = () =>
    run(async () => {
      setIotCheck('checking');
      const res = await operatorApi.retryIoT(i.incidentId);
      await new Promise((r) => setTimeout(r, 700));
      setIotCheck(res.restored ? 'restored' : 'lost');
      await detail.reload();
    }).then((r) => {
      if (r === null) setIotCheck('idle');
    });

  const handle = () =>
    run(
      async () => {
        const res = await operatorApi.handleIncident(i.incidentId, { faultType, priority, staffId: staffId || undefined, plan: t(plan) });
        setConfirming(false);
        setOutcome({ kind: 'processed', affected: res.outcome.affectedScheduleTasks, alternatives: res.outcome.alternativeHubs, priority, inUse: res.outcome.vehicleInUse });
        await detail.reload();
      },
      (err) => {
        if (err instanceof ApiError && err.code === 'INCIDENT_ALREADY_HANDLED') {
          setConfirming(false);
          setOutcome({ kind: 'alreadyHandled' });
          void detail.reload();
          return true;
        }
      },
    );

  const close = () =>
    run(async () => {
      await operatorApi.closeIncident(i.incidentId);
      setClosing(false);
      setOutcome({ kind: 'closed' });
      await detail.reload();
    });

  return (
    <>
      <div className="page-head">
        <button className="btn" onClick={() => navigate('/incidents')}>
          <ArrowLeft size={16} />
          {t('inc.backToList')}
        </button>
        <div>
          <h1 className="page-title row">
            <span className="mono">{i.incidentId}</span>
            <Badge tone={i.status === 'OPEN' ? 'danger' : i.status === 'IN_PROGRESS' ? 'info' : 'success'}>{t(`incidentStatus.${i.status}`)}</Badge>
          </h1>
          <p className="page-desc">{t('inc.detailTitle')}</p>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <div className="col" style={{ gap: 16 }}>
          <Card>
            <CardHead title={t('inc.info')} icon={<Info size={18} color="var(--primary)" />} right={<Badge tone={priorityTone(i.priority)}>{t(`priority.${i.priority}`)}</Badge>} />
            <div className="card-pad kv">
              <span>{t('inc.faultType').replace(' *', '')}</span>
              <span className="bold">{t(`fault.${i.faultType}`)}</span>
              <span>{t('inc.resourceCode')}</span>
              <span className="mono bold">
                {i.resourceId} <span className="muted" style={{ fontFamily: 'Inter' }}>· {t(`resource.${i.resourceType}`)}</span>
              </span>
              <span>Hub</span>
              <span>{hubName}</span>
              <span>{t('inc.recordedAt')}</span>
              <span className="mono">{formatDateTime(i.createdAt)}</span>
              <span>{t('inc.col.source')}</span>
              <span>{i.reportedBy}</span>
              <span>{t('inc.resourceState')}</span>
              <span>{i.resourceStatus ? <Badge tone="neutral">{t(`vehicleStatus.${i.resourceStatus}`) !== `vehicleStatus.${i.resourceStatus}` ? t(`vehicleStatus.${i.resourceStatus}`) : t(`pointStatus.${i.resourceStatus}`) !== `pointStatus.${i.resourceStatus}` ? t(`pointStatus.${i.resourceStatus}`) : i.resourceStatus === 'ONLINE' ? t('common.online') : t('common.offline')}</Badge> : '—'}</span>
              <span>{t('inc.description')}</span>
              <span>{i.description}</span>
              {i.assignedStaff && (
                <>
                  <span>{t('inc.assignee')}</span>
                  <span>{i.assignedStaff.fullName}</span>
                </>
              )}
              {i.resolutionPlan && (
                <>
                  <span>{t('inc.plan').replace(' *', '')}</span>
                  <span>{i.resolutionPlan}</span>
                </>
              )}
            </div>
          </Card>

          {(i.affectedRequests?.length ?? 0) > 0 && (
            <Banner tone="warning" title={t('inc.affectedRequests', { n: i.affectedRequests!.length })}>
              {i.affectedRequests!.map((r) => `${r.reservationId} · ${r.studentName ?? ''} · ${formatTime(r.timeSlot?.start ?? r.createdAt)}`).join(' | ')}
            </Banner>
          )}

          <Card>
            <CardHead title={t('inc.log')} icon={<History size={18} color="var(--text-muted)" />} />
            <div className="card-pad timeline">
              {[...i.log].reverse().map((l, idx) => (
                <div className="tl-item" key={idx}>
                  <span className={`tl-dot${idx === 0 ? ' now' : ' done'}`}>
                    <CircleCheck size={12} />
                  </span>
                  <div>
                    <div className="small">{l.text}</div>
                    <div className="tiny subtle mono">{formatDateTime(l.at)}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="col" style={{ gap: 16 }}>
          {isIoT && i.status === 'OPEN' && (
            <Card className="card-pad">
              <div className="row bold">
                <Wifi size={18} color="var(--primary)" /> {t('inc.retryIot')}
              </div>
              <p className="small muted" style={{ margin: '6px 0 12px' }}>
                UC14 Alt 4 · <span className="mono">{i.resourceId}</span>
              </p>
              {iotCheck === 'checking' && (
                <Banner tone="info" icon={<Spinner />} title={t('inc.checkingIot')} />
              )}
              {iotCheck === 'restored' && <Banner tone="success" title={t('inc.iotRestored')} />}
              {iotCheck === 'lost' && <Banner tone="danger" title={t('inc.iotStillLost')} />}
              <button className="btn" style={{ marginTop: 12 }} onClick={retryIoT} disabled={busy}>
                <RefreshCw size={16} className={iotCheck === 'checking' ? 'spin' : ''} />
                {t('inc.retryIot')}
              </button>
            </Card>
          )}

          {i.status === 'OPEN' ? (
            <Card>
              <CardHead title={t('inc.classify')} icon={<ShieldCheck size={18} color="var(--primary)" />} />
              <div className="card-pad col" style={{ gap: 14 }}>
                <label className="field">
                  <span className="label">{t('inc.faultType')}</span>
                  <select className="select" value={faultType} onChange={(e) => setFaultType(e.target.value as IncidentFaultType)}>
                    {FAULTS.map((f) => (
                      <option key={f} value={f}>
                        {t(`fault.${f}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="field">
                  <span className="label">{t('inc.priority')}</span>
                  <div className="row wrap">
                    {PRIORITIES.map((p) => (
                      <button key={p} className={`chip${priority === p ? ' on' : ''}`} onClick={() => setPriority(p)}>
                        {t(`priority.${p}`)}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="field">
                  <span className="label">{t('inc.plan')}</span>
                  <select className="select" value={plan} onChange={(e) => setPlan(e.target.value)}>
                    {PLANS.map((p) => (
                      <option key={p} value={p}>
                        {t(p)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="label">{t('inc.assignee')}</span>
                  <select className="select" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                    <option value="">{t('inc.assigneeNone')}</option>
                    {staff.data?.map((s) => (
                      <option key={s.staffId} value={s.staffId}>
                        {s.fullName} · {s.currentZone}
                      </option>
                    ))}
                  </select>
                </label>
                {i.resourceType === 'SHARED_VEHICLE' && (
                  <Banner tone={alreadyInspect || inUse ? 'info' : 'warning'}>{alreadyInspect ? t('inc.alreadyInspect') : inUse ? t('inc.vehicleInUse') : t('inc.willIsolateVehicle')}</Banner>
                )}
                {i.resourceType === 'CHARGING_POINT' && <Banner tone="warning">{t('inc.willIsolatePoint')}</Banner>}
              </div>
              <div className="card-foot">
                <button className="btn" onClick={() => setOutcome({ kind: 'cancelled' })}>
                  {t('inc.cancelAction')}
                </button>
                <div className="spacer" />
                <button className="btn primary" onClick={() => setConfirming(true)}>
                  <Wrench size={16} />
                  {t('inc.confirmHandle')}
                </button>
              </div>
            </Card>
          ) : i.status === 'IN_PROGRESS' ? (
            <Card className="card-pad">
              <Banner tone="info" title={t('incidentStatus.IN_PROGRESS')}>
                {i.assignedStaff ? `${t('inc.assignee')}: ${i.assignedStaff.fullName}` : t('inc.assigneeNone')}
              </Banner>
              <button className="btn primary" style={{ marginTop: 14 }} onClick={() => setClosing(true)}>
                <CircleCheck size={16} />
                {t('inc.closeIncident')}
              </button>
            </Card>
          ) : (
            <Banner tone="success" title={t('inc.closedTitle')}>
              {formatDateTime(i.resolvedAt)}
            </Banner>
          )}
        </div>
      </div>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        tone="warning"
        icon={<TriangleAlert size={22} />}
        title={inUse ? t('inc.processTitle', { res: i.resourceId }) : t('inc.isolateTitle', { res: i.resourceId })}
        desc={inUse ? t('inc.processInUseDesc') : t('inc.isolateDesc', { hub: hubName })}
        footer={
          <>
            <button className="btn" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn primary" onClick={handle} disabled={busy}>
              {busy && <Spinner />}
              {t('common.confirm')}
            </button>
          </>
        }
      >
        <div className="kv hl-box">
          <span>{t('inc.faultType').replace(' *', '')}</span>
          <span className="bold">{t(`fault.${faultType}`)}</span>
          <span>{t('inc.priority').replace(' *', '')}</span>
          <span>
            <Badge tone={priorityTone(priority)}>{t(`priority.${priority}`)}</Badge>
          </span>
          <span>{t('inc.plan').replace(' *', '')}</span>
          <span>{t(plan)}</span>
          <span>{t('inc.assignee')}</span>
          <span>{staffName ?? t('inc.assigneeNone')}</span>
        </div>
      </Modal>

      <Modal
        open={closing}
        onClose={() => setClosing(false)}
        tone="success"
        icon={<CircleCheck size={22} />}
        title={t('inc.closeTitle', { id: i.incidentId })}
        desc={t('inc.closeDesc')}
        footer={
          <>
            <button className="btn" onClick={() => setClosing(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn primary" onClick={close} disabled={busy}>
              {t('common.confirm')}
            </button>
          </>
        }
      />

      <Modal
        open={outcome !== null}
        onClose={() => setOutcome(null)}
        tone={outcome?.kind === 'processed' && outcome.affected ? 'warning' : outcome?.kind === 'alreadyHandled' ? 'danger' : outcome?.kind === 'cancelled' ? 'neutral' : 'success'}
        icon={outcome?.kind === 'processed' && outcome.affected ? <Zap size={22} /> : outcome?.kind === 'alreadyHandled' ? <TriangleAlert size={22} /> : <CircleCheck size={22} />}
        title={
          outcome?.kind === 'processed'
            ? outcome.affected
              ? t('inc.affectedTitle')
              : t('inc.processedTitle')
            : outcome?.kind === 'closed'
              ? t('inc.closedTitle')
              : outcome?.kind === 'alreadyHandled'
                ? t('inc.alreadyHandled')
                : t('inc.cancelledTitle')
        }
        desc={
          outcome?.kind === 'processed'
            ? outcome.affected
              ? t('inc.affectedDesc', { res: i.resourceId, hubs: outcome.alternatives.map(hubNameOf).join(', ') || '—' })
              : outcome.inUse
                ? t('inc.processedInUseDesc', { id: i.incidentId, res: i.resourceId, priority: t(`priority.${outcome.priority}`) })
                : t('inc.processedDesc', { id: i.incidentId, priority: t(`priority.${outcome.priority}`) })
            : outcome?.kind === 'cancelled'
              ? t('inc.cancelledDesc')
              : undefined
        }
        footer={
          <>
            {outcome?.kind === 'processed' && outcome.affected && (
              <button className="btn" onClick={() => navigate('/charging')}>
                <Zap size={16} />
                {t('inc.goCharging')}
              </button>
            )}
            <button className="btn primary" onClick={() => (outcome?.kind === 'cancelled' ? setOutcome(null) : navigate('/incidents'))}>
              {outcome?.kind === 'cancelled' ? t('common.close') : t('inc.backToList')}
            </button>
          </>
        }
      />
    </>
  );
}
