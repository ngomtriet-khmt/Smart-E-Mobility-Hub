import { formatDateTime, formatTime } from '@ehub/ui-common';
import { ArrowLeft, Check, CircleCheck, Clock, MapPin, Send, TriangleAlert, Truck, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { operatorApi } from '../../api/operator-api';
import { Badge, Banner, Battery, Card, CardHead, Loading, Modal, Progress } from '../../components/ui/primitives';
import { baseUI, useT } from '../../core/base-ui';
import { useAction, useAsync } from '../../core/use-async';
import { useRealtime } from '../../realtime/socket';

/** W08–W10 – Theo dõi yêu cầu điều chuyển (UC15 bước 11–13, Exception 4: hoàn thành một phần). */
export function TransferDetailPage() {
  const t = useT();
  const navigate = useNavigate();
  const { requestId = '' } = useParams();
  const [params] = useSearchParams();
  const req = useAsync(() => operatorApi.transfer(requestId), [requestId]);
  const overview = useAsync(() => operatorApi.overview(), []);
  const { busy, run } = useAction();
  const [arrived, setArrived] = useState(false);
  const [damaged, setDamaged] = useState<string[]>([]);
  const [reportMode, setReportMode] = useState<'none' | 'damaged'>('none');
  const [result, setResult] = useState<'done' | 'partial' | null>(null);

  useRealtime(['dispatch:update', 'network:update'], () => {
    void req.reload();
    void overview.reload();
  }, 2500);

  if (!req.data) return <Loading />;
  const r = req.data;
  const src = overview.data?.hubs.find((h) => h.hubId === r.source.hubId);
  const tgt = overview.data?.hubs.find((h) => h.hubId === r.target.hubId);
  const pending = r.status === 'PENDING';
  const moved = r.movedVehicleIds.length;
  const priorityLabel = t(`priorityDispatch.${r.priority === 'URGENT' ? 'URGENT' : 'NORMAL'}`);

  const simulateArrival = () =>
    run(async () => {
      await operatorApi.demoTransferArrival(r.requestId, damaged);
      setArrived(true);
      baseUI.showMessage(t('dsp.simArrived', { n: r.vehicleCount - damaged.length }), 'info');
    });

  const report = (success: boolean) =>
    run(async () => {
      const updated = await operatorApi.reportTransfer(r.requestId, success, damaged);
      req.setData(updated);
      setReportMode('none');
      setResult(updated.status === 'COMPLETED' ? 'done' : 'partial');
      void overview.reload();
    });

  return (
    <>
      <div className="page-head">
        <button className="btn" onClick={() => navigate('/dispatch')}>
          <ArrowLeft size={16} />
          {t('dsp.list')}
        </button>
        <div>
          <h1 className="page-title row">
            {t('dsp.requestTitle', { id: r.requestId })}
            <Badge tone={r.status === 'COMPLETED' ? 'success' : pending ? 'info' : 'danger'}>{t(`transferStatus.${r.status}`)}</Badge>
          </h1>
          <p className="page-desc">
            {t('dsp.requestDesc', { n: r.vehicleCount, src: r.source.name, tgt: r.target.name, time: formatTime(r.createdAt) })} · {priorityLabel} · {r.staff.fullName}
          </p>
        </div>
      </div>

      {params.get('created') && pending && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="success" title={t('dsp.createdTitle')}>
            {t('dsp.createdDesc', { staff: r.staff.fullName, src: r.source.name, tgt: r.target.name, n: r.vehicleCount, priority: priorityLabel })}
          </Banner>
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.6fr) minmax(320px, 1fr)', alignItems: 'start' }}>
        <div className="col" style={{ gap: 16 }}>
          <Card>
            <CardHead title={t('dsp.currentResources')} sub={t('dsp.currentResourcesDesc')} />
            <div className="card-pad grid g2">
              {[src, tgt].map(
                (h, i) =>
                  h && (
                    <div className="hl-box" key={h.hubId}>
                      <div className="tiny subtle bold" style={{ textTransform: 'uppercase' }}>{i === 0 ? t('dsp.sourceHub') : t('dsp.targetHub')}</div>
                      <div className="bold" style={{ margin: '4px 0 8px' }}>{h.name}</div>
                      <div className="row small" style={{ gap: 14 }}>
                        <span>
                          {t('dsp.ready')} <b>{h.availableVehicles}</b>
                        </span>
                        <span>
                          {t('dsp.freeCap')} <b>{h.freeParkingSlots}</b>/{h.totalCapacity}
                        </span>
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <Progress value={h.occupancyRate} color={h.occupancyRate >= 90 ? 'var(--warning)' : undefined} />
                      </div>
                    </div>
                  ),
              )}
            </div>
          </Card>

          <Card>
            <CardHead title={t('dsp.heldVehicles')} sub={t('dsp.heldVehiclesDesc')} right={<Badge tone="info" plain>{r.vehicleCount}</Badge>} />
            <table className="table">
              <thead>
                <tr>
                  {reportMode === 'damaged' && <th />}
                  <th>{t('dsp.col.code')}</th>
                  <th>{t('dsp.col.battery')}</th>
                  <th>{t('dsp.col.state')}</th>
                  <th>{t('dsp.col.position')}</th>
                </tr>
              </thead>
              <tbody>
                {r.vehicles.map((v) => {
                  const atTarget = r.movedVehicleIds.includes(v.vehicleId);
                  return (
                    <tr key={v.vehicleId}>
                      {reportMode === 'damaged' && (
                        <td>
                          <input
                            type="checkbox"
                            checked={damaged.includes(v.vehicleId)}
                            onChange={() => setDamaged((d) => (d.includes(v.vehicleId) ? d.filter((x) => x !== v.vehicleId) : [...d, v.vehicleId]))}
                            style={{ accentColor: 'var(--danger)' }}
                          />
                        </td>
                      )}
                      <td className="mono bold">{v.vehicleId}</td>
                      <td>
                        <Battery level={v.batteryLevel} />
                      </td>
                      <td>
                        <Badge tone={v.status === 'PENDING_TRANSFER' ? 'neutral' : v.status === 'AVAILABLE' ? 'success' : 'danger'}>{t(`vehicleStatus.${v.status}`)}</Badge>
                      </td>
                      <td className="small">
                        <MapPin size={13} /> {v.hub?.name ?? '—'}
                        {atTarget && <Check size={14} color="var(--success)" style={{ marginLeft: 6 }} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </div>

        <div className="col" style={{ gap: 16 }}>
          <Card>
            <CardHead title={t('dsp.progress')} sub={pending ? t('dsp.progressDesc') : formatDateTime(r.completedAt)} />
            <div className="card-pad">
              <div className="row">
                <span className="bold" style={{ fontSize: 26 }}>
                  {moved}/{r.vehicleCount}
                </span>
                <span className="small subtle">{t('dsp.progressUnit')}</span>
              </div>
              <div style={{ margin: '10px 0' }}>
                <Progress value={(moved / r.vehicleCount) * 100} color={r.status === 'PARTIAL_OR_FAILED' ? 'var(--warning)' : 'var(--success)'} />
              </div>
              <div className="timeline" style={{ marginTop: 14 }}>
                <TL done title={t('dsp.tl.created')} desc={t('dsp.tl.createdDesc', { n: r.vehicleCount })} time={formatTime(r.createdAt)} />
                <TL done title={t('dsp.tl.notified')} desc={t('dsp.tl.notifiedDesc', { staff: r.staff.fullName, priority: priorityLabel })} time={formatTime(r.createdAt)} />
                <TL done={!pending} now={pending} title={t('dsp.tl.doing')} desc={t('dsp.tl.doingDesc')} />
                <TL done={!pending} title={t('dsp.tl.verify')} desc={t('dsp.tl.verifyDesc')} time={r.completedAt ? formatTime(r.completedAt) : t('dsp.tl.waiting')} />
              </div>
            </div>
          </Card>

          {pending && (
            <Card className="card-pad col" style={{ gap: 10 }}>
              <Banner tone="info" icon={<Clock size={18} style={{ flexShrink: 0 }} />} title={t('dsp.holdNote', { hub: r.target.name })}>
                {t('dsp.holdNoteDesc', { n: r.vehicleCount })}
              </Banner>
              <div className="tiny subtle bold" style={{ textTransform: 'uppercase', marginTop: 4 }}>{t('common.demoTools')}</div>
              <button className="btn" onClick={() => setReportMode((m) => (m === 'damaged' ? 'none' : 'damaged'))}>
                <Wrench size={16} />
                {t('dsp.reportDamaged')} {damaged.length > 0 && `(${damaged.length})`}
              </button>
              <button className="btn" onClick={simulateArrival} disabled={busy}>
                {arrived ? <Check size={16} color="var(--success)" /> : <Truck size={16} />}
                {t('dsp.simArrive')}
              </button>
              <div className="divider" style={{ margin: '4px 0' }} />
              <button className="btn primary" onClick={() => report(true)} disabled={busy}>
                <Send size={16} />
                {t('dsp.reportDone')}
              </button>
              <button className="btn" onClick={() => report(false)} disabled={busy}>
                <X size={16} />
                {t('dsp.reportFail')}
              </button>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={result !== null}
        onClose={() => setResult(null)}
        tone={result === 'done' ? 'success' : 'warning'}
        icon={result === 'done' ? <CircleCheck size={22} /> : <TriangleAlert size={22} />}
        title={result === 'done' ? t('dsp.doneTitle') : t('dsp.partialTitle')}
        desc={
          result === 'done'
            ? t('dsp.doneDesc', { moved, n: r.vehicleCount, tgt: r.target.name })
            : t('dsp.partialDesc', { moved, n: r.vehicleCount, src: r.source.name, tgt: r.target.name })
        }
        footer={
          <>
            {result === 'partial' && (
              <button className="btn" onClick={() => navigate('/incidents')}>
                <Wrench size={16} />
                {t('dsp.toIncidents')}
              </button>
            )}
            <button className="btn primary" onClick={() => navigate('/dispatch')}>
              {t('dsp.list')}
            </button>
          </>
        }
      />
    </>
  );
}

function TL({ title, desc, time, done, now }: { title: string; desc: string; time?: string; done?: boolean; now?: boolean }) {
  return (
    <div className="tl-item">
      <span className={`tl-dot${done ? ' done' : now ? ' now' : ''}`}>{done ? <Check size={12} /> : <Clock size={12} />}</span>
      <div>
        <div className="row small">
          <span className="bold">{title}</span>
          <div className="spacer" />
          {time && <span className="mono tiny subtle">{time}</span>}
        </div>
        <div className="tiny subtle">{desc}</div>
      </div>
    </div>
  );
}
