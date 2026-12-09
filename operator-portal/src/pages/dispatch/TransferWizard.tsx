import { ApiError, formatTime, type AlertView, type HubView, type PriorityLevel, type ProposalView, type StaffView } from '@ehub/ui-common';
import { ArrowRight, CircleAlert, CircleCheck, Info, Send, Truck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { operatorApi } from '../../api/operator-api';
import { Badge, Banner, Battery, Card, CardHead, Modal, Progress, Spinner, Steps } from '../../components/ui/primitives';
import { baseUI, useT } from '../../core/base-ui';
import { useAction } from '../../core/use-async';

interface Props {
  open: boolean;
  alert: AlertView | null;
  hubs: HubView[];
  staff: StaffView[];
  onClose: () => void;
  onCreated: (requestId: string) => void;
}

/** W04–W07 – Tạo yêu cầu điều chuyển (UC15 bước 3–10, Alt 1 thủ công, Alt 3 sửa đề xuất, Exception 1–3). */
export function TransferWizard({ open, alert, hubs, staff, onClose, onCreated }: Props) {
  const t = useT();
  const alertId = alert?.alertId ?? null;
  const [step, setStep] = useState(0);
  const [proposal, setProposal] = useState<ProposalView | null>(null);
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [priority, setPriority] = useState<PriorityLevel>('NORMAL');
  const [staffId, setStaffId] = useState('');
  const [proposedAt, setProposedAt] = useState(new Date());
  const [problem, setProblem] = useState<{ tone: 'warning' | 'danger'; title: string; desc?: string } | null>(null);
  const [modifyErrors, setModifyErrors] = useState<string[]>([]);
  const { busy, run } = useAction();

  // Mở wizard: đề xuất từ cảnh báo (bước 3–5) hoặc để trống cho tạo thủ công (Alt 1).
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setProblem(null);
    setModifyErrors([]);
    setProposal(null);
    setStaffId(staff.find((s) => s.isAvailable)?.staffId ?? '');
    if (alertId) {
      void run(
        async () => {
          const res = await operatorApi.proposalFromAlert(alertId);
          applyProposal(res.proposal, true);
          setPriority(res.proposal.target.availabilityRate <= 5 ? 'URGENT' : 'NORMAL');
        },
        (err) => {
          if (err instanceof ApiError && err.code === 'NO_SURPLUS_HUB') {
            setProblem({ tone: 'danger', title: t('dsp.noSurplus') });
            return true;
          }
        },
      );
    } else {
      const src = [...hubs].sort((a, b) => b.occupancyRate - a.occupancyRate)[0];
      const tgt = [...hubs].sort((a, b) => a.availabilityRate - b.availabilityRate).find((h) => h.hubId !== src?.hubId);
      setSourceId(src?.hubId ?? '');
      setTargetId(tgt?.hubId ?? '');
      if (src && tgt) void loadManual(src.hubId, tgt.hubId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, alertId]);

  function applyProposal(p: ProposalView, preselect: boolean) {
    setProposal(p);
    setSourceId(p.source.hubId);
    setTargetId(p.target.hubId);
    setProposedAt(new Date());
    if (preselect) setSelected(p.candidates.slice(0, p.recommendedCount).map((v) => v.vehicleId));
  }

  const loadManual = (src: string, tgt: string) =>
    run(
      async () => {
        setProblem(null);
        const res = await operatorApi.manualProposal(src, tgt);
        applyProposal(res.proposal, true);
      },
      (err) => {
        if (err instanceof ApiError) {
          setProposal(null);
          setSelected([]);
          setProblem({ tone: 'danger', title: baseUI.describeError(err) });
          return true;
        }
      },
    );

  // Alt 3: thêm bớt xe → kiểm tra hợp lệ và tính lại dự báo trên server.
  const reproject = (ids: string[]) =>
    run(
      async () => {
        setSelected(ids);
        setModifyErrors([]);
        if (ids.length === 0) return;
        const res = await operatorApi.manualProposal(sourceId, targetId, ids);
        setProposal((p) => (p ? { ...res.proposal, candidates: p.candidates } : res.proposal));
      },
      (err) => {
        if (err instanceof ApiError && err.code === 'VALIDATION_FAILED') {
          setModifyErrors(((err.details as { errors?: string[] })?.errors ?? [err.message]) as string[]);
          return true;
        }
      },
    );

  const confirm = () =>
    run(
      async () => {
        setProblem(null);
        const res = await operatorApi.confirmTransfer({ sourceHubId: sourceId, targetHubId: targetId, vehicleIds: selected, priority, staffId, relatedAlertId: alertId ?? undefined });
        if (!res.request) {
          // Exception 1: tài nguyên vừa thay đổi → loại xe không hợp lệ, đề xuất xe thay thế, quay lại bước 1.
          const next = selected.filter((id) => !res.removedVehicleIds.includes(id)).concat(res.replacementVehicleIds);
          setProblem({
            tone: 'warning',
            title: t('dsp.changedTitle'),
            desc: t('dsp.changedDesc', { removed: res.removedVehicleIds.join(', '), replacement: res.replacementVehicleIds.join(', ') || '—' }),
          });
          const fresh = await operatorApi.manualProposal(sourceId, targetId);
          setProposal(fresh.proposal);
          setSelected(next);
          setStep(0); // UC15 Exception 1 (TC UC15-05): quay lại bước 1 để người vận hành xem lại danh sách xe mới
          return;
        }
        onCreated(res.request.requestId);
      },
      (err) => {
        if (err instanceof ApiError && (err.code === 'TARGET_HUB_FULL' || err.code === 'STATE_UNVERIFIABLE')) {
          setProblem({ tone: 'danger', title: err.code === 'TARGET_HUB_FULL' ? t('dsp.targetFullTitle') : err.message, desc: err.code === 'TARGET_HUB_FULL' ? err.message : undefined });
          setStep(0);
          return true;
        }
      },
    );

  const source = hubs.find((h) => h.hubId === sourceId) ?? proposal?.source;
  const target = hubs.find((h) => h.hubId === targetId) ?? proposal?.target;
  const staffName = staff.find((s) => s.staffId === staffId)?.fullName ?? '—';
  const candidates = useMemo(() => proposal?.candidates ?? [], [proposal]);

  const toggle = (id: string) => void reproject(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      icon={<Truck size={22} />}
      title={alertId ? t('dsp.fromAlertTitle') : t('dsp.manualTitle')}
      desc={
        alert && proposal
          ? t('dsp.fromAlertDesc', { alert: t(`alertType.${alert!.type}`), hub: alert!.hub.name, time: formatTime(proposedAt) })
          : t('dsp.manualDesc')
      }
      footer={
        <>
          <span className="small subtle" style={{ marginRight: 'auto' }}>{t('dsp.footerDraft')}</span>
          <button className="btn" onClick={step === 0 ? onClose : () => setStep(0)}>
            {step === 0 ? t('common.cancel') : t('common.back')}
          </button>
          {step === 0 ? (
            <button className="btn primary" disabled={busy || !proposal || selected.length === 0 || !staffId || modifyErrors.length > 0} onClick={() => setStep(1)}>
              {t('dsp.toReview')}
              <ArrowRight size={16} />
            </button>
          ) : (
            <button className="btn primary" disabled={busy || selected.length === 0} onClick={confirm}>
              {busy ? <Spinner /> : <Send size={16} />}
              {t('dsp.confirmCreate')}
            </button>
          )}
        </>
      }
    >
      <div style={{ marginBottom: 16 }}>
        <Steps steps={[t('dsp.step1'), t('dsp.step2'), t('dsp.step3')]} current={step} />
      </div>

      {problem && (
        <div style={{ marginBottom: 14 }}>
          <Banner tone={problem.tone} title={problem.title}>
            {problem.desc}
          </Banner>
        </div>
      )}

      {step === 0 ? (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', alignItems: 'start' }}>
          <div className="col" style={{ gap: 14 }}>
            <Card>
              <CardHead title={t('dsp.hubsCard')} sub={t('dsp.hubsCardDesc')} right={<Badge tone="info" plain>{t('dsp.editable')}</Badge>} />
              <div className="card-pad grid" style={{ gridTemplateColumns: '1fr auto 1fr', alignItems: 'end' }}>
                <HubPicker label={t('dsp.sourceHub')} value={sourceId} hubs={hubs} exclude={targetId} onChange={(id) => { setSourceId(id); void loadManual(id, targetId); }} />
                <ArrowRight size={20} color="var(--primary)" style={{ marginBottom: 10 }} />
                <HubPicker label={t('dsp.targetHub')} value={targetId} hubs={hubs} exclude={sourceId} onChange={(id) => { setTargetId(id); void loadManual(sourceId, id); }} />
              </div>
            </Card>

            <Card>
              <CardHead
                title={t('dsp.vehiclesTitle')}
                sub={proposal ? t('dsp.vehiclesDesc', { n: proposal.recommendedCount }) : undefined}
                right={<Badge tone="info" plain>{t('dsp.selectedCount', { n: selected.length })}</Badge>}
              />
              {modifyErrors.length > 0 && (
                <div style={{ padding: '12px 16px 0' }}>
                  <Banner tone="danger" title={modifyErrors.join(' ')} />
                </div>
              )}
              <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('dsp.col.pick')}</th>
                      <th>{t('dsp.col.code')}</th>
                      <th>{t('dsp.col.battery')}</th>
                      <th>{t('dsp.col.state')}</th>
                      <th>{t('dsp.col.reservation')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.map((v) => (
                      <tr key={v.vehicleId} className={`clickable${selected.includes(v.vehicleId) ? ' selected' : ''}`} onClick={() => toggle(v.vehicleId)}>
                        <td>
                          <input type="checkbox" readOnly checked={selected.includes(v.vehicleId)} style={{ accentColor: 'var(--primary)' }} />
                        </td>
                        <td className="mono bold">{v.vehicleId}</td>
                        <td>
                          <Battery level={v.batteryLevel} />
                        </td>
                        <td>
                          <Badge tone="success">{t(`vehicleStatus.${v.status}`)}</Badge>
                        </td>
                        <td className="subtle">{t('common.none')}</td>
                      </tr>
                    ))}
                    {proposal?.nonEligibleAtSource.map((v) => (
                      <tr key={v.vehicleId} style={{ opacity: 0.55 }}>
                        <td>
                          <input type="checkbox" disabled />
                        </td>
                        <td className="mono">{v.vehicleId}</td>
                        <td>
                          <Battery level={v.batteryLevel} />
                        </td>
                        <td>
                          <Badge tone="neutral">{t(`vehicleStatus.${v.status}`)}</Badge>
                        </td>
                        <td className="small subtle">{t('dsp.notEligible')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="card-foot tiny subtle">
                <Info size={14} /> {t('dsp.eligibleNote')}
              </div>
            </Card>
          </div>

          <div className="col" style={{ gap: 14 }}>
            <Card>
              <CardHead title={t('dsp.forecast')} sub={t('dsp.forecastDesc')} />
              {proposal && source && target ? (
                <div className="card-pad col" style={{ gap: 12 }}>
                  <ForecastRow name={source.name} label={t('dsp.freeCap')} before={Math.round(source.occupancyRate)} after={proposal.projection.sourceOccupancyRate} />
                  <ForecastRow
                    name={target.name}
                    label={t('dsp.ready')}
                    before={Math.round(target.availabilityRate)}
                    after={Math.round((proposal.projection.targetAvailable / Math.max(1, target.totalCapacity)) * 100)}
                    good
                  />
                  <Banner tone="success" icon={<CircleCheck size={18} style={{ flexShrink: 0 }} />} title={t('dsp.resolves', { n: selected.length })}>
                    {t('dsp.forecastNote')}
                  </Banner>
                </div>
              ) : (
                <div className="card-pad muted small">—</div>
              )}
            </Card>
            <Card>
              <CardHead title={t('dsp.priorityCard')} sub={t('dsp.priorityCardDesc')} />
              <div className="card-pad col" style={{ gap: 12 }}>
                <div className="row">
                  {(['NORMAL', 'URGENT'] as PriorityLevel[]).map((p) => (
                    <button key={p} className={`chip${priority === p ? ' on' : ''}`} onClick={() => setPriority(p)}>
                      {t(`priorityDispatch.${p}`)}
                    </button>
                  ))}
                </div>
                <label className="field">
                  <span className="label">{t('dsp.staff')}</span>
                  <select className="select" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                    {staff.map((s) => (
                      <option key={s.staffId} value={s.staffId}>
                        {s.fullName} · {s.currentZone}
                      </option>
                    ))}
                  </select>
                  <span className="tiny subtle">{t('dsp.staffNote')}</span>
                </label>
                <Banner tone="info" title={t('dsp.notHeld')}>
                  {t('dsp.notHeldDesc')}
                </Banner>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid g2">
          <Card className="card-pad">
            <div className="bold" style={{ marginBottom: 10 }}>{t('dsp.reviewTitle')}</div>
            <p className="small muted" style={{ marginTop: 0 }}>{t('dsp.reviewDesc')}</p>
            <div className="kv">
              <span>{t('dsp.reviewRoute')}</span>
              <span className="bold">
                {source?.name} → {target?.name}
              </span>
              <span>{t('dsp.reviewVehicles')}</span>
              <span className="mono">
                {selected.length} · {selected.join(', ')}
              </span>
              <span>{t('dsp.reviewPriority')}</span>
              <span>
                <Badge tone={priority === 'URGENT' ? 'danger' : 'info'}>{t(`priorityDispatch.${priority}`)}</Badge>
              </span>
              <span>{t('dsp.reviewStaff')}</span>
              <span>{staffName}</span>
            </div>
          </Card>
          <Card className="card-pad">
            <Banner tone="warning" icon={<CircleAlert size={18} style={{ flexShrink: 0 }} />} title={t('dsp.notHeld')}>
              {t('dsp.notHeldDesc')}
            </Banner>
          </Card>
        </div>
      )}
    </Modal>
  );
}

function HubPicker({ label, value, hubs, exclude, onChange }: { label: string; value: string; hubs: HubView[]; exclude: string; onChange: (id: string) => void }) {
  const t = useT();
  const hub = hubs.find((h) => h.hubId === value);
  const status = hub ? (hub.occupancyRate >= 90 ? t('dsp.nearFull') : hub.availabilityRate <= 10 ? t('dsp.shortage') : t('dsp.normal')) : '';
  return (
    <label className="field">
      <span className="label">{label}</span>
      <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {hubs
          .filter((h) => h.hubId !== exclude)
          .map((h) => (
            <option key={h.hubId} value={h.hubId}>
              {h.name}
            </option>
          ))}
      </select>
      {hub && (
        <span className="tiny subtle">
          {t('dsp.ready')} {hub.availableVehicles} · {t('dsp.usedLine', { used: hub.usedParkingSlots, cap: hub.totalCapacity, pct: Math.round(hub.occupancyRate) })} · {status}
        </span>
      )}
    </label>
  );
}

function ForecastRow({ name, label, before, after, good }: { name: string; label: string; before: number; after: number; good?: boolean }) {
  return (
    <div className="hl-box">
      <div className="row small">
        <span className="bold">{name}</span>
        <span className="subtle">· {label}</span>
        <div className="spacer" />
        <span className="mono">
          {before}% → <b style={{ color: good ? 'var(--success-text)' : after >= 90 ? 'var(--warning-text)' : 'var(--success-text)' }}>{Math.round(after)}%</b>
        </span>
      </div>
      <div style={{ marginTop: 8 }}>
        <Progress value={after} color={good ? 'var(--success)' : after >= 90 ? 'var(--warning)' : 'var(--success)'} />
      </div>
    </div>
  );
}
