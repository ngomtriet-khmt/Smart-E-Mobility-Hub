import { toDateKey, combineDateTime, campusParts, ApiError, formatRange, formatTime, type RecommendationView, type ScenarioType, type SimulationResultView, type SnapshotHubView, type SnapshotView } from '@ehub/ui-common';
import { CircleCheck, Info, Clock, FlaskConical, Gauge, Play, RefreshCw, RotateCcw, Sparkles, TrendingUp, TriangleAlert, Truck, Users, X, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { operatorApi, type AppliedAction } from '../../api/operator-api';
import { CampusMap } from '../../components/map/CampusMap';
import { Badge, Banner, Card, CardHead, Empty, Loading, Modal, Spinner, StatCard, priorityTone } from '../../components/ui/primitives';
import { baseUI, useT } from '../../core/base-ui';
import { useAction } from '../../core/use-async';

const SCENARIOS: ScenarioType[] = ['DEMAND_SURGE', 'HUB_PARKING_FULL', 'CHARGER_FAILURE', 'CHARGING_SURGE', 'VEHICLE_CONCENTRATION', 'WEATHER_CONGESTION'];
const statusColor = { BALANCED: 'var(--success)', OVERLOAD_RISK: 'var(--warning)', DEPLETED: 'var(--danger)' } as const;

function defaultWindow(): { start: string; end: string } {
  // Mặc định: từ đầu giờ kế tiếp, kéo dài 2 giờ (theo giờ Việt Nam).
  // Khung giờ nằm trong cùng một ngày, nên sau 22:00 thì dùng 22:00–23:59 để không vượt qua nửa đêm.
  const h = campusParts().hour + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (h + 2 > 24) return { start: '22:00', end: '23:59' };
  return { start: `${pad(h)}:00`, end: `${pad(h + 2 === 24 ? 23 : h + 2)}:${h + 2 === 24 ? '59' : '00'}` };
}

function toIso(hhmm: string): string {
  return combineDateTime(toDateKey(new Date()), hhmm);
}

/** W22–W25 – Mô phỏng What-if (UC17 khởi tạo, UC18 cấu hình, UC19 đánh giá, UC20 đề xuất, UC21 áp dụng). */
export function SimulationPage() {
  const t = useT();
  const [snapshot, setSnapshot] = useState<SnapshotView | null>(null);
  const [result, setResult] = useState<SimulationResultView | null>(null);
  const [maxSurge, setMaxSurge] = useState(500);
  const [congHelp, setCongHelp] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [scenarioType, setScenarioType] = useState<ScenarioType>('DEMAND_SURGE');
  const [affected, setAffected] = useState<string[]>([]);
  const [win, setWin] = useState(defaultWindow());
  const [demandPct, setDemandPct] = useState(150);
  const [reducePct, setReducePct] = useState(30);
  const [failed, setFailed] = useState(2);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [view, setView] = useState<'sim' | 'live'>('sim');
  const [selectedRecs, setSelectedRecs] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [applied, setApplied] = useState<AppliedAction[] | null>(null);
  const [liveChanged, setLiveChanged] = useState(false);
  const [ready, setReady] = useState(false);
  const { busy, run } = useAction();

  // UC17: mở màn hình → lấy trạng thái hiện có hoặc chụp snapshot mới.
  const start = () =>
    run(
      async () => {
        setStartError(null);
        setLiveChanged(false);
        const res = await operatorApi.startSimulation();
        setSnapshot(res.snapshot);
        setMaxSurge(res.maxSurgePct);
        setResult(null);
        setApplied(null);
        if (affected.length === 0) setAffected(res.snapshot.hubs.slice(0, 2).map((h) => h.hubId));
      },
      (err) => {
        setStartError(err instanceof ApiError && err.code === 'INSUFFICIENT_DATA' ? t('sim.insufficient') : baseUI.describeError(err));
        return true;
      },
    );

  useEffect(() => {
    void run(async () => {
      const s = await operatorApi.simulationState();
      setMaxSurge(s.maxSurgePct);
      if (s.snapshot) {
        setSnapshot(s.snapshot);
        setResult(s.result);
        setSelectedRecs(s.result?.recommendations.filter((r) => r.selected).map((r) => r.recommendationId) ?? []);
        setAffected(s.snapshot.hubs.slice(0, 2).map((h) => h.hubId));
      } else {
        await start();
      }
    }).finally(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // UC18–UC20: cấu hình kịch bản → Engine đánh giá → đề xuất.
  const runScenario = () =>
    run(
      async () => {
        setFieldErrors({});
        const res = await operatorApi.runScenario({
          scenarioType,
          affectedHubIds: affected,
          windowStart: toIso(win.start),
          windowEnd: toIso(win.end),
          demandIncreasePct: demandPct,
          vehicleReductionPct: reducePct,
          failedChargerCount: failed,
        });
        setResult(res.result);
        setSnapshot(res.snapshot);
        const preselected = res.result.recommendations.filter((r) => r.selected);
        // Mặc định chọn sẵn mọi phương án, người vận hành bỏ chọn phương án không muốn áp dụng (UC20).
        setSelectedRecs((preselected.length ? preselected : res.result.recommendations).map((r) => r.recommendationId));
        setView('sim');
      },
      (err) => {
        if (err instanceof ApiError && err.code === 'VALIDATION_FAILED') {
          const d = (err.details ?? {}) as { errors?: string[]; fields?: Record<string, string> };
          setFieldErrors(d.fields ?? { general: (d.errors ?? [err.message]).join(' ') });
          return true;
        }
        if (err instanceof ApiError && err.code === 'SIMULATION_ENGINE_UNAVAILABLE') {
          setFieldErrors({ general: t('sim.engineDown') });
          return true;
        }
      },
    );

  const reset = () =>
    run(async () => {
      const res = await operatorApi.resetScenario();
      setResult(null);
      setFieldErrors({});
      if (res.snapshot) setSnapshot(res.snapshot);
      setScenarioType('DEMAND_SURGE');
      setWin(defaultWindow());
      setDemandPct(150);
      setReducePct(30);
      setFailed(2);
    });

  // UC21: áp dụng các phương án đã chọn vào hệ thống thật.
  const apply = () =>
    run(
      async () => {
        const res = await operatorApi.applyRecommendations(selectedRecs);
        setConfirming(false);
        setApplied(res.actions);
        setResult(null);
        setSnapshot(null);
      },
      (err) => {
        if (err instanceof ApiError && err.code === 'LIVE_STATE_CHANGED') {
          setConfirming(false);
          setLiveChanged(true);
          return true;
        }
      },
    );

  const exit = () =>
    run(async () => {
      await operatorApi.closeSimulation();
      setSnapshot(null);
      setResult(null);
      setApplied(null);
    });

  if (!ready) return <Loading />;

  const hours = Math.max(0.25, (new Date(toIso(win.end)).getTime() - new Date(toIso(win.start)).getTime()) / 3_600_000);
  const hubsForMap: SnapshotHubView[] = snapshot ? (view === 'sim' && result ? snapshot.hubs : snapshot.baseline) : [];
  const demandOf = (h: SnapshotHubView) => Math.round((h.predictedDemand / Math.max(1, h.totalCapacity * 0.25 * hours)) * 100);
  const hubName = (id: string | null) => snapshot?.hubs.find((h) => h.hubId === id)?.hubName ?? id ?? '';
  const level = result ? (result.congestionProbabilityPct >= 60 ? t('effect.HIGH') : result.congestionProbabilityPct >= 30 ? t('effect.MEDIUM') : t('effect.LOW')) : '';

  const needsDemand = ['DEMAND_SURGE', 'CHARGING_SURGE', 'WEATHER_CONGESTION', 'VEHICLE_CONCENTRATION'].includes(scenarioType);
  const needsReduction = ['DEMAND_SURGE', 'WEATHER_CONGESTION', 'HUB_PARKING_FULL'].includes(scenarioType);
  const needsChargers = scenarioType === 'CHARGER_FAILURE';

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('sim.title')}</h1>
          <p className="page-desc">{t('sim.desc')}</p>
        </div>
        <div className="spacer" />
        {snapshot && (
          <>
            <Badge tone="success">{t('sim.systemOk')}</Badge>
            <span className="small subtle mono">{t('sim.snapshotAt', { time: formatTime(snapshot.capturedAt, true) })}</span>
            <button className="btn" onClick={exit} disabled={busy}>
              <X size={16} />
              {t('sim.exit')}
            </button>
          </>
        )}
      </div>

      {startError && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="danger" title={startError} action={<button className="btn sm" onClick={start}>{t('common.retry')}</button>} />
        </div>
      )}
      {liveChanged && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="warning" title={t('sim.liveChanged')} action={<button className="btn sm primary" onClick={start}><RefreshCw size={14} />{t('sim.newSnapshot')}</button>} />
        </div>
      )}
      {applied && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="success" title={t('sim.appliedTitle')} action={<button className="btn sm" onClick={start}>{t('sim.newSnapshot')}</button>}>
            {t('sim.appliedDesc')}
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {applied.map((a) => (
                <li key={a.recommendationId} style={{ color: a.ok ? 'var(--success-text)' : 'var(--danger-text)' }}>
                  {a.ok ? '✓' : '✗'} {a.detail}
                </li>
              ))}
            </ul>
          </Banner>
        </div>
      )}

      {!snapshot ? (
        !applied && !startError && (
          <Card>
            <Empty icon={<FlaskConical size={26} />} title={t('sim.title')} desc={t('sim.empty')} action={<button className="btn primary" onClick={start} disabled={busy}><Play size={16} />{t('sim.newSnapshot')}</button>} />
          </Card>
        )
      ) : (
        <>
          <div className="grid" style={{ gridTemplateColumns: '360px minmax(0, 1fr)', alignItems: 'start', marginBottom: 16 }}>
            <Card>
              <CardHead title={t('sim.panel')} sub={t('sim.panelDesc')} icon={<FlaskConical size={18} color="var(--primary)" />} />
              <div className="card-pad col" style={{ gap: 14 }}>
                <label className="field">
                  <span className="label">{t('sim.type')}</span>
                  <select className="select" value={scenarioType} onChange={(e) => setScenarioType(e.target.value as ScenarioType)}>
                    {SCENARIOS.map((s) => (
                      <option key={s} value={s}>
                        {t(`scenario.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="field">
                  <span className="label">{t('sim.affected')}</span>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {snapshot.hubs.map((h) => (
                      <button key={h.hubId} className={`chip${affected.includes(h.hubId) ? ' on' : ''}`} onClick={() => setAffected((a) => (a.includes(h.hubId) ? a.filter((x) => x !== h.hubId) : [...a, h.hubId]))}>
                        {h.hubName}
                      </button>
                    ))}
                  </div>
                  {fieldErrors.affectedHubIds && <span className="field-err">{fieldErrors.affectedHubIds}</span>}
                </div>
                <div className="field">
                  <span className="label">{t('sim.window')}</span>
                  <div className="row">
                    <input className={`input mono${fieldErrors.timeWindow ? ' err' : ''}`} type="time" value={win.start} onChange={(e) => setWin((w) => ({ ...w, start: e.target.value }))} />
                    –
                    <input className={`input mono${fieldErrors.timeWindow ? ' err' : ''}`} type="time" value={win.end} onChange={(e) => setWin((w) => ({ ...w, end: e.target.value }))} />
                  </div>
                  {fieldErrors.timeWindow && <span className="field-err">{fieldErrors.timeWindow}</span>}
                </div>
                <div className="field">
                  <span className="label">{t('sim.magnitude')}</span>
                  {needsDemand && (
                    <Slider label={t('sim.demandPct')} value={demandPct} max={maxSurge + 400} onChange={setDemandPct} error={fieldErrors.demandIncreasePct} warnAbove={maxSurge} />
                  )}
                  {needsReduction && <Slider label={t('sim.reducePct')} value={reducePct} max={100} onChange={setReducePct} error={fieldErrors.vehicleReductionPct} />}
                  {needsChargers && <Slider label={t('sim.failedChargers')} value={failed} max={12} unit="" onChange={setFailed} error={fieldErrors.failedChargerCount} />}
                </div>
                {fieldErrors.general && <Banner tone="danger" title={fieldErrors.general} />}
                <button className="btn primary block lg" onClick={runScenario} disabled={busy || affected.length === 0}>
                  {busy ? <Spinner /> : <Play size={16} />}
                  {t('sim.run')}
                </button>
                <button className="btn block" onClick={reset} disabled={busy}>
                  <RotateCcw size={16} />
                  {t('sim.reset')}
                </button>
              </div>
            </Card>

            <Card>
              <CardHead
                title={t('sim.mapTitle')}
                sub={t('sim.mapDesc')}
                right={
                  <div className="seg">
                    <button className={view === 'live' ? 'on' : ''} onClick={() => setView('live')}>
                      {t('sim.realMap')}
                    </button>
                    <button className={view === 'sim' ? 'on' : ''} onClick={() => setView('sim')} disabled={!result}>
                      {t('sim.simMap')}
                    </button>
                  </div>
                }
              />
              <div className="card-pad">
                <CampusMap
                  height={470}
                  markers={hubsForMap.map((h) => ({
                    id: h.hubId,
                    latitude: h.latitude,
                    longitude: h.longitude,
                    label: h.hubName,
                    color: statusColor[h.loadStatus],
                    value: view === 'sim' && result ? `${demandOf(h)}%` : String(h.availableVehicles),
                    pulse: view === 'sim' && !!result && h.loadStatus === 'DEPLETED',
                    selected: affected.includes(h.hubId),
                  }))}
                  onSelect={(id) => setAffected((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))}
                  overlay={
                    <>
                      {view === 'sim' && result && (
                        <div className="badge b-info plain" style={{ position: 'absolute', top: 12, left: 12 }}>
                          <FlaskConical size={13} /> {t('sim.modeBadge', { range: formatRange(toIso(win.start), toIso(win.end)) })}
                        </div>
                      )}
                      <div className="card small" style={{ position: 'absolute', bottom: 12, left: 12, padding: '8px 12px' }}>
                        <div className="bold tiny" style={{ marginBottom: 4 }}>{t('sim.legend')}</div>
                        {(['DEPLETED', 'OVERLOAD_RISK', 'BALANCED'] as const).map((s) => (
                          <div key={s} className="row tiny" style={{ gap: 6 }}>
                            <span style={{ width: 10, height: 10, borderRadius: '50%', background: statusColor[s] }} />
                            {s === 'DEPLETED' ? t('sim.legendOver') : s === 'OVERLOAD_RISK' ? t('sim.legendHigh') : t('sim.legendOk')}
                          </div>
                        ))}
                      </div>
                    </>
                  }
                />
                {result && (
                  <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
                    {snapshot.hubs
                      .filter((h) => h.loadStatus !== 'BALANCED')
                      .map((h) => (
                        <div key={h.hubId} className="hl-box small" style={{ borderLeft: `3px solid ${statusColor[h.loadStatus]}` }}>
                          <div className="bold">{h.hubName}</div>
                          <div className="tiny subtle">
                            {t('sim.demandLine', { pct: demandOf(h) })} · {t('sim.leftLine', { n: h.availableVehicles, cap: h.totalCapacity })}
                          </div>
                          <Badge tone={h.loadStatus === 'DEPLETED' ? 'danger' : 'warning'}>{t(`loadSim.${h.loadStatus}`)}</Badge>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {result ? (
            <>
              <Banner tone="info" icon={<Sparkles size={18} style={{ flexShrink: 0 }} />} title={result.headline} />
              <div className="grid g4" style={{ margin: '16px 0' }}>
                <StatCard icon={<TriangleAlert size={18} />} iconBg="var(--danger-soft)" iconColor="var(--danger)" label={t('sim.kpiAffected')} value={result.affectedHubCount} foot={t('sim.kpiAffectedFoot')} />
                <StatCard icon={<TrendingUp size={18} />} iconBg="var(--warning-soft)" iconColor="var(--warning)" label={t('sim.kpiDemand')} value={`+${result.additionalDemandCount}`} foot={t('sim.kpiDemandFoot')} />
                <StatCard icon={<Users size={18} />} iconBg="var(--primary-soft)" iconColor="var(--primary)" label={t('sim.kpiShort')} value={result.vehicleShortageCount} unit={t('st.vehiclesUnit')} foot={t('sim.kpiShortFoot')} />
                <StatCard icon={<Gauge size={18} />} iconBg="var(--danger-soft)" iconColor="var(--danger)" label={
                    <span className="row" style={{ gap: 4 }}>
                      {t('sim.kpiCongestion')}
                      <button className="link-btn" title={t('sim.congestionHelp')} aria-label={t('sim.congestionHelp')} onClick={() => setCongHelp((v) => !v)} style={{ display: 'inline-flex' }}>
                        <Info size={13} />
                      </button>
                    </span>
                  }
                  value={`${result.congestionProbabilityPct}%`} foot={t('sim.kpiCongestionFoot', { level })} />
              </div>
              {congHelp && (
                <div style={{ marginBottom: 16 }}>
                  <Banner tone="info" title={t('sim.congestionHelpTitle')}>
                    {t('sim.congestionHelp')}
                  </Banner>
                </div>
              )}
              <Card>
                <CardHead title={t('sim.recs')} right={<Badge tone="info" plain>{t('sim.selectedRecs', { n: selectedRecs.length })}</Badge>} />
                {result.recommendations.length === 0 ? (
                  <Empty icon={<CircleCheck size={24} />} title={t('sim.noRecs')} />
                ) : (
                  <div className="grid g3" style={{ padding: 16 }}>
                    {result.recommendations.map((r) => (
                      <RecCard
                        key={r.recommendationId}
                        rec={r}
                        hubName={hubName}
                        selected={selectedRecs.includes(r.recommendationId)}
                        onToggle={() => setSelectedRecs((s) => (s.includes(r.recommendationId) ? s.filter((x) => x !== r.recommendationId) : [...s, r.recommendationId]))}
                      />
                    ))}
                  </div>
                )}
                <div className="card-foot">
                  <span className="small subtle">{t('sim.selectedRecs', { n: selectedRecs.length })}</span>
                  <div className="spacer" />
                  <button className="btn primary" onClick={() => setConfirming(true)} disabled={selectedRecs.length === 0 || busy}>
                    <Zap size={16} />
                    {t('sim.apply')}
                  </button>
                </div>
              </Card>
            </>
          ) : (
            <Card className="card-pad muted">{t('sim.empty')}</Card>
          )}
        </>
      )}

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        tone="warning"
        icon={<TriangleAlert size={22} />}
        title={t('sim.applyTitle')}
        desc={t('sim.applyDesc', { n: selectedRecs.length })}
        footer={
          <>
            <button className="btn" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </button>
            <button className="btn primary" onClick={apply} disabled={busy}>
              {busy && <Spinner />}
              {t('sim.applyConfirm')}
            </button>
          </>
        }
      >
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {result?.recommendations
            .filter((r) => selectedRecs.includes(r.recommendationId))
            .map((r) => (
              <li key={r.recommendationId} className="small">
                {r.description}
              </li>
            ))}
        </ul>
      </Modal>
    </>
  );
}

function Slider({ label, value, max, onChange, error, unit = '%', warnAbove }: { label: string; value: number; max: number; onChange: (v: number) => void; error?: string; unit?: string; warnAbove?: number }) {
  return (
    <div style={{ marginBottom: 6 }}>
      <div className="row small">
        <span className="muted">{label}</span>
        <div className="spacer" />
        <input
          className={`input mono${error ? ' err' : ''}`}
          type="number"
          value={value}
          onChange={(e) => onChange(Math.round(Number(e.target.value) || 0))}
          style={{ width: 84, height: 30, textAlign: 'right', color: warnAbove && value > warnAbove ? 'var(--danger-text)' : undefined }}
        />
        <span className="subtle" style={{ width: 12 }}>{unit}</span>
      </div>
      <input type="range" min={0} max={max} value={Math.min(value, max)} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--primary)' }} />
      {error && <div className="field-err">{error}</div>}
    </div>
  );
}

function RecCard({ rec, hubName, selected, onToggle }: { rec: RecommendationView; hubName: (id: string | null) => string; selected: boolean; onToggle: () => void }) {
  const t = useT();
  const Icon = rec.type === 'TRANSFER_VEHICLES' ? Truck : rec.type === 'ADJUST_CHARGING_SCHEDULE' ? Zap : Users;
  return (
    <div className="hl-box" style={{ cursor: 'pointer', borderColor: selected ? 'var(--primary)' : undefined, background: selected ? 'var(--primary-soft)' : undefined }} onClick={onToggle}>
      <div className="row">
        <input type="checkbox" readOnly checked={selected} style={{ accentColor: 'var(--primary)' }} />
        <Icon size={18} color="var(--primary)" />
        <span className="bold">{t(`recType.${rec.type}`, { n: rec.vehicleCount })}</span>
      </div>
      <div className="small" style={{ margin: '8px 0' }}>
        {rec.type === 'REDIRECT_USERS' ? `${hubName(rec.sourceHubId)} → ${hubName(rec.targetHubId)}` : rec.sourceHubId ? `${hubName(rec.sourceHubId)}${rec.targetHubId ? ' → ' + hubName(rec.targetHubId) : ''}` : ''}
      </div>
      <div className="tiny muted">{rec.description}</div>
      <div className="row wrap tiny" style={{ marginTop: 10, gap: 6 }}>
        <Badge tone="neutral" plain>
          <Clock size={12} /> {t('sim.recTime')}: {rec.estimatedTimeMinutes}′
        </Badge>
        <Badge tone={rec.effectiveness === 'HIGH' ? 'success' : rec.effectiveness === 'MEDIUM' ? 'warning' : 'neutral'} plain>
          {t('sim.recEffect')}: {t(`effect.${rec.effectiveness}`)}
        </Badge>
        <Badge tone={priorityTone(rec.priority)} plain>
          {t(`priority.${rec.priority}`)}
        </Badge>
      </div>
    </div>
  );
}
