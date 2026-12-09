import { formatRange, formatTime, toDateKey, withCampusTime, type ChargingTaskView, type PriorityLevel, type ScheduleView, type ValidationView } from '@ehub/ui-common';
import { BatteryLow, CalendarCheck, CircleAlert, CircleCheck, ClipboardList, Database, Filter, Pencil, PlugZap, RefreshCw, Sparkles, TriangleAlert, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { operatorApi, type Adjustment, type ChargingContext } from '../../api/operator-api';
import { Badge, Banner, Battery, Card, CardHead, Empty, Loading, Modal, Spinner, StatCard, priorityTone, type Tone } from '../../components/ui/primitives';
import { useT } from '../../core/base-ui';
import { useAction } from '../../core/use-async';
import { useRealtime } from '../../realtime/socket';

const PRIORITIES: PriorityLevel[] = ['URGENT', 'HIGH', 'NORMAL', 'LOW'];
type Dialog = 'confirm' | 'changed' | 'missing' | 'saveFail' | 'success' | null;

const taskTone = (s: ChargingTaskView['status']): Tone =>
  s === 'APPROVED' || s === 'COMPLETED' ? 'success' : s === 'CONFLICT' ? 'danger' : s === 'ADJUSTED' ? 'warning' : s === 'IN_PROGRESS' ? 'info' : 'neutral';

const hhmm = (iso: string) => formatTime(iso);
const withTime = (iso: string, time: string) => withCampusTime(iso, time);

/** W12–W21 – Lịch sạc thông minh (UC16: xem, điều chỉnh, kiểm tra lại và phê duyệt lịch AUTO-02). */
export function ChargingPage() {
  const t = useT();
  const navigate = useNavigate();
  const [proposed, setProposed] = useState<ScheduleView | null>(null);
  const [ctx, setCtx] = useState<ChargingContext | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, Adjustment>>({});
  const [validation, setValidation] = useState<ValidationView | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [verifiedAt, setVerifiedAt] = useState<Date | null>(null);
  // Bộ lọc chỉ để xem. Phê duyệt luôn áp dụng cho toàn bộ lịch đề xuất (UC16 bước 8).
  const [hubFilter, setHubFilter] = useState<string | null>(null);
  const { busy, run } = useAction();

  const load = (regenerate = false) =>
    run(async () => {
      const res = await operatorApi.schedule(regenerate);
      setProposed(res.proposed);
      setCtx(res);
      setLoaded(true);
    });

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRealtime(['charging:update', 'demo:reset'], () => {
    if (!adjusting && dialog === null) void load();
  }, 2500);

  const tasks = useMemo(() => {
    const list = proposed?.tasks ?? [];
    const rank = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 } as const;
    return [...list].sort((a, b) => rank[a.priority] - rank[b.priority] || a.batteryLevel - b.batteryLevel);
  }, [proposed]);

  if (!loaded || !ctx) return <Loading />;

  const shiftRange = formatRange(ctx.shift.start, ctx.shift.end);
  const filterHub = hubFilter ? ctx.hubs.find((h) => h.hubId === hubFilter) ?? null : null;
  const shown = filterHub ? tasks.filter((x) => x.hub.hubId === filterHub.hubId) : tasks;
  // Chip lọc lấy theo lịch đề xuất; nếu chưa có đề xuất thì theo lịch hiện hành.
  const chipSource = tasks.length > 0 ? tasks : ctx.activeSchedule?.tasks ?? [];
  const hubTaskCount = (hubId: string) => chipSource.filter((x) => x.hub.hubId === hubId).length;
  const filterHubs = ctx.hubs.filter((h) => hubTaskCount(h.hubId) > 0);
  const lowBattery = shown.filter((x) => x.vehicleKind === 'SHARED' && x.batteryLevel < 20);
  const mix = {
    high: shown.filter((x) => x.priority === 'HIGH' || x.priority === 'URGENT').length,
    normal: shown.filter((x) => x.priority === 'NORMAL').length,
    low: shown.filter((x) => x.priority === 'LOW').length,
  };
  const stat = filterHub
    ? {
        pending: filterHub.pendingRequests,
        free: filterHub.freeChargers,
        chargers: filterHub.points.length,
        faulty: filterHub.points.filter((x) => !x.operational).map((x) => x.pointCode),
      }
    : { pending: ctx.totals.pendingRequests, free: ctx.totals.freeChargers, chargers: ctx.totals.chargers, faulty: ctx.totals.faulty };
  const adjustedCount = tasks.filter((x) => x.status === 'ADJUSTED').length;
  const pointsOf = (hubId: string) => ctx.hubs.find((h) => h.hubId === hubId)?.points ?? [];
  const editOf = (task: ChargingTaskView): Adjustment =>
    edits[task.taskId] ?? { taskId: task.taskId, start: task.timeSlot.start, end: task.timeSlot.end, pointId: task.pointId, priority: task.priority };
  const setEdit = (task: ChargingTaskView, patch: Partial<Adjustment>) => setEdits((e) => ({ ...e, [task.taskId]: { ...editOf(task), ...patch } }));

  const startAdjust = () => {
    setAdjusting(true);
    setSelected([]);
    setEdits({});
    setValidation(null);
  };
  const cancelAdjust = () => {
    setAdjusting(false);
    setSelected([]);
    setEdits({});
    setValidation(null);
    void load();
  };

  // Alt 2 (5b–5e): gửi điều chỉnh, server kiểm tra trùng cổng/khung giờ, cổng lỗi, ngoài ca.
  const checkAndUpdate = () =>
    run(async () => {
      const adjustments = selected.map((id) => editOf(tasks.find((x) => x.taskId === id)!));
      const res = await operatorApi.adjustSchedule(adjustments);
      setValidation(res.validation);
      setCtx(res);
      if (res.validation.valid) {
        setProposed(res.draft);
        setAdjusting(false);
        setSelected([]);
        setEdits({});
      } else {
        setProposed(res.draft);
      }
    });

  // Bước 6–7: kiểm tra lại tài nguyên trước khi hiện hộp xác nhận (Exception 1, 2).
  const requestApproval = () =>
    run(async () => {
      const res = await operatorApi.verifySchedule();
      setCtx(res);
      if (res.outcome === 'OK') {
        setVerifiedAt(new Date());
        setDialog('confirm');
      } else if (res.outcome === 'RESOURCE_CHANGED') {
        setProposed(res.proposed);
        setDialog('changed');
      } else if (res.outcome === 'MISSING_DATA') {
        setDialog('missing');
      } else {
        setProposed(null);
      }
    });

  // Bước 8–10 (Exception 3 khi lưu thất bại).
  const approve = () =>
    run(async () => {
      const res = await operatorApi.approveSchedule();
      if (!res.saved) {
        setDialog('saveFail');
        return;
      }
      setDialog('success');
      setProposed(res.proposed);
      setValidation(null);
      const fresh = await operatorApi.schedule(false).catch(() => null);
      if (fresh) setCtx(fresh);
    });

  const active = ctx.activeSchedule;
  const flaggedCodes = ctx.flags.map((f) => ctx.hubs.find((h) => h.hubId === f.hubId)?.points.find((p) => p.pointId === f.pointId)?.pointCode ?? f.pointId);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('chg.title')}</h1>
          <p className="page-desc">{t('chg.desc')}</p>
        </div>
        <div className="spacer" />
        <Badge tone="info" plain>
          <Sparkles size={13} /> {t('chg.byAuto')}
        </Badge>
        <button className="btn" onClick={() => load(true)} disabled={busy || adjusting}>
          <RefreshCw size={16} />
          {t('chg.regenerate')}
        </button>
      </div>

      {ctx.flags.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="warning" title={t('chg.flagBanner')}>
            {t('chg.flagDesc', { list: flaggedCodes.join(', ') })}
          </Banner>
        </div>
      )}

      {chipSource.length > 0 && (
        <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          <span className="small subtle row" style={{ gap: 4 }}>
            <Filter size={14} /> {t('chg.filterHub')}
          </span>
          <button className={`chip${hubFilter === null ? ' on' : ''}`} onClick={() => setHubFilter(null)}>
            {t('chg.filterAll', { n: chipSource.length })}
          </button>
          {filterHubs.map((h) => (
            <button key={h.hubId} className={`chip${hubFilter === h.hubId ? ' on' : ''}`} onClick={() => setHubFilter(hubFilter === h.hubId ? null : h.hubId)}>
              {h.name} · {hubTaskCount(h.hubId)}
            </button>
          ))}
        </div>
      )}

      <div className="grid g4" style={{ marginBottom: 16 }}>
        <StatCard icon={<ClipboardList size={18} />} iconBg="var(--primary-soft)" iconColor="var(--primary)" label={t('chg.proposedCount')} value={shown.length} unit={t('chg.perShift', { range: shiftRange })} foot={t('chg.priorityMix', mix)} />
        <StatCard
          icon={<BatteryLow size={18} />}
          iconBg="var(--danger-soft)"
          iconColor="var(--danger)"
          label={t('chg.lowBattery')}
          value={lowBattery.length}
          unit={t('chg.lowBatteryUnit')}
          foot={lowBattery.length ? t('chg.lowBatteryFoot', { range: shiftRange }) : t('chg.lowBatteryNone')}
          footTone={lowBattery.length ? 'danger' : undefined}
        />
        <StatCard
          icon={<CalendarCheck size={18} />}
          iconBg="var(--warning-soft)"
          iconColor="var(--warning)"
          label={t('chg.pending')}
          value={stat.pending}
          unit={t('chg.pendingUnit')}
          foot={stat.pending ? t('chg.pendingFoot') : t('chg.pendingNone')}
        />
        <StatCard
          icon={<PlugZap size={18} />}
          iconBg="var(--success-soft)"
          iconColor="var(--success)"
          label={t('chg.free')}
          value={stat.free}
          unit={t('chg.freeUnit', { n: stat.chargers })}
          foot={stat.faulty.length ? t('chg.freeFoot', { list: stat.faulty.join(', ') }) : t('chg.freeFootOk')}
          footTone={stat.faulty.length ? 'warning' : undefined}
        />
      </div>

      {adjusting && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="info" icon={<Pencil size={18} style={{ flexShrink: 0 }} />} title={t('chg.adjustBanner')}>
            {t('chg.adjustBannerDesc')}
          </Banner>
        </div>
      )}
      {validation && !validation.valid && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="danger" title={t('chg.invalidBanner', { n: Object.keys(validation.fieldErrors).length || validation.errors.length })}>
            {t('chg.invalidDesc')}
          </Banner>
        </div>
      )}
      {validation?.valid && !adjusting && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="success" title={t('chg.updatedBanner')}>
            {t('chg.updatedDesc')}
          </Banner>
        </div>
      )}

      {!proposed || tasks.length === 0 ? (
        <Card>
          <Empty
            icon={<CircleCheck size={26} />}
            title={t('chg.emptyTitle')}
            desc={t('chg.emptyDesc')}
            action={
              <div className="row" style={{ justifyContent: 'center' }}>
                <button className="btn" onClick={() => navigate('/overview')}>
                  {t('chg.toOverview')}
                </button>
                <button className="btn primary" onClick={() => load(true)} disabled={busy}>
                  <RefreshCw size={16} />
                  {t('chg.regenerate')}
                </button>
              </div>
            }
          />
        </Card>
      ) : (
        <Card>
          <CardHead
            title={t('chg.table', { range: shiftRange })}
            sub={filterHub ? t('chg.tableDescFiltered', { n: shown.length, total: tasks.length, hub: filterHub.name }) : t('chg.tableDesc', { n: tasks.length, hubs: proposed.hubCount })}
            right={
              adjusting ? (
                <Badge tone="warning">{t('chg.adjusting', { n: selected.length })}</Badge>
              ) : adjustedCount > 0 ? (
                <Badge tone="warning">{t('chg.adjustedTag', { n: adjustedCount })}</Badge>
              ) : null
            }
          />
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  {adjusting && <th />}
                  <th>{t('chg.col.priority')}</th>
                  <th>{t('chg.col.vehicle')}</th>
                  <th>{t('chg.col.battery')}</th>
                  <th>{t('chg.col.hub')}</th>
                  <th>{t('chg.col.point')}</th>
                  <th>{t('chg.col.slot')}</th>
                  <th>{t('chg.col.reason')}</th>
                  <th>{t('chg.col.status')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((task) => {
                  const isSel = selected.includes(task.taskId);
                  const err = validation?.fieldErrors[task.taskId];
                  const e = editOf(task);
                  return (
                    <tr key={task.taskId} className={err ? 'invalid' : isSel ? 'selected' : ''}>
                      {adjusting && (
                        <td>
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={() => setSelected((s) => (s.includes(task.taskId) ? s.filter((x) => x !== task.taskId) : [...s, task.taskId]))}
                            style={{ accentColor: 'var(--primary)' }}
                          />
                        </td>
                      )}
                      <td>
                        {adjusting && isSel ? (
                          <select className="select" style={{ height: 32, width: 120 }} value={e.priority} onChange={(ev) => setEdit(task, { priority: ev.target.value as PriorityLevel })}>
                            {PRIORITIES.map((p) => (
                              <option key={p} value={p}>
                                {t(`priority.${p}`)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Badge tone={priorityTone(task.priority)}>{t(`priority.${task.priority}`)}</Badge>
                        )}
                      </td>
                      <td>
                        <div className="mono bold">{task.vehicleId}</div>
                        <div className="tiny subtle">{task.vehicleKind === 'SHARED' ? t('chg.shared') : `${t('chg.private')}${task.studentName ? ' · ' + task.studentName : ''}`}</div>
                      </td>
                      <td>
                        <Battery level={task.batteryLevel} />
                      </td>
                      <td className="small">
                        <button className="link-btn" title={t('chg.filterThisHub')} onClick={() => setHubFilter(hubFilter === task.hub.hubId ? null : task.hub.hubId)}>
                          {task.hub.name}
                        </button>
                      </td>
                      <td>
                        {adjusting && isSel ? (
                          <select className={`select${err ? ' err' : ''}`} style={{ height: 32, width: 140 }} value={e.pointId} onChange={(ev) => setEdit(task, { pointId: ev.target.value })}>
                            {pointsOf(task.hub.hubId).map((p) => (
                              <option key={p.pointId} value={p.pointId}>
                                {p.pointCode}
                                {p.operational ? '' : ` · ${t('pointStatus.FAULTY')}`}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="mono" style={!task.pointOperational ? { color: 'var(--danger-text)', fontWeight: 600 } : undefined}>
                            {task.pointCode}
                          </span>
                        )}
                      </td>
                      <td>
                        {adjusting && isSel ? (
                          <div className="row" style={{ gap: 4 }}>
                            <input className={`input mono${err ? ' err' : ''}`} type="time" style={{ height: 32, width: 104, padding: '0 6px' }} value={hhmm(e.start)} onChange={(ev) => setEdit(task, { start: withTime(e.start, ev.target.value) })} />
                            –
                            <input className={`input mono${err ? ' err' : ''}`} type="time" style={{ height: 32, width: 104, padding: '0 6px' }} value={hhmm(e.end)} onChange={(ev) => setEdit(task, { end: withTime(e.end, ev.target.value) })} />
                          </div>
                        ) : (
                          <span className="mono">{formatRange(task.timeSlot.start, task.timeSlot.end)}</span>
                        )}
                        {err && <div className="field-err" style={{ maxWidth: 260 }}>{err}</div>}
                      </td>
                      <td className="small muted" style={{ maxWidth: 220 }}>{task.priorityReason}</td>
                      <td>
                        <Badge tone={taskTone(task.status)}>{t(`taskStatus.${task.status}`)}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="card-foot">
            <span className="small subtle">
              {t('chg.footInfo', { current: active ? t('chg.currentAt', { time: formatTime(active.approvedAt) }) : t('chg.currentNone') })}
            </span>
            <div className="spacer" />
            {adjusting ? (
              <>
                <span className="small subtle">{t('chg.selectedRows', { n: selected.length })}</span>
                <button className="btn" onClick={cancelAdjust}>
                  {t('chg.cancelAdjust')}
                </button>
                <button className="btn primary" onClick={checkAndUpdate} disabled={busy || selected.length === 0}>
                  {busy && <Spinner />}
                  {t('chg.checkUpdate')}
                </button>
              </>
            ) : (
              <>
                <button className="btn" onClick={startAdjust}>
                  <Pencil size={16} />
                  {t('chg.adjust')}
                </button>
                {filterHub && <span className="small subtle">{t('chg.approveAllNote', { n: tasks.length })}</span>}
                <button className="btn primary" onClick={requestApproval} disabled={busy}>
                  {busy ? <Spinner /> : <CircleCheck size={16} />}
                  {filterHub ? t('chg.approveAll', { n: tasks.length }) : t('chg.approve')}
                </button>
              </>
            )}
          </div>
        </Card>
      )}

      {active && (
        <Card style={{ marginTop: 16 }}>
          <CardHead
            title={t('chg.activeSchedule')}
            sub={`${active.scheduleId} · ${formatRange(active.shiftWindow.start, active.shiftWindow.end)} · ${active.approvedBy ?? ''} · ${formatTime(active.approvedAt)}`}
            icon={<Zap size={18} color="var(--success)" />}
          />
          <div style={{ maxHeight: 280, overflowY: 'auto' }}>
            <table className="table">
              <tbody>
                {active.tasks.filter((x) => !filterHub || x.hub.hubId === filterHub.hubId).map((task) => (
                  <tr key={task.taskId}>
                    <td className="mono bold">{task.vehicleId}</td>
                    <td className="small">
                      <button className="link-btn" title={t('chg.filterThisHub')} onClick={() => setHubFilter(hubFilter === task.hub.hubId ? null : task.hub.hubId)}>
                        {task.hub.name}
                      </button>
                    </td>
                    <td className="mono">{task.pointCode}</td>
                    <td className="mono">{formatRange(task.timeSlot.start, task.timeSlot.end)}</td>
                    <td>
                      <Badge tone={taskTone(task.status)}>{t(`taskStatus.${task.status}`)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={dialog === 'confirm'}
        onClose={() => setDialog(null)}
        icon={<CalendarCheck size={22} />}
        title={t('chg.confirmTitle')}
        desc={t('chg.confirmDesc', { time: formatTime(verifiedAt ?? new Date(), true) })}
        footer={
          <>
            <button className="btn" onClick={() => setDialog(null)}>
              {t('common.cancel')}
            </button>
            <button className="btn primary" onClick={approve} disabled={busy}>
              {busy && <Spinner />}
              {t('chg.confirmApprove')}
            </button>
          </>
        }
      >
        {proposed && (
          <div className="kv hl-box">
            <span>{t('chg.sumTasks')}</span>
            <span className="bold">{t('chg.sumTasksVal', { n: tasks.length, hubs: proposed.hubCount })}</span>
            <span>{t('chg.sumWindow')}</span>
            <span className="mono">
              {shiftRange} · {toDateKey(new Date(ctx.shift.start)).split('-').reverse().join('/')}
            </span>
            <span>{t('chg.sumRequests')}</span>
            <span>{tasks.filter((x) => x.vehicleKind === 'PRIVATE').length}</span>
            <span>{t('chg.sumReplace')}</span>
            <span>{active ? `${active.scheduleId}` : t('chg.currentNone')}</span>
          </div>
        )}
      </Modal>

      <Modal
        open={dialog === 'changed'}
        onClose={() => setDialog(null)}
        tone="warning"
        icon={<TriangleAlert size={22} />}
        title={t('chg.changedTitle')}
        desc={t('chg.changedDesc')}
        footer={
          <button className="btn primary" onClick={() => setDialog(null)}>
            {t('common.close')}
          </button>
        }
      />
      <Modal
        open={dialog === 'missing'}
        onClose={() => setDialog(null)}
        tone="danger"
        icon={<Database size={22} />}
        title={t('chg.missingTitle')}
        desc={t('chg.missingDesc')}
        footer={
          <>
            <button className="btn" onClick={() => setDialog(null)}>
              {t('common.close')}
            </button>
            <button className="btn primary" onClick={() => { setDialog(null); void requestApproval(); }}>
              {t('common.retry')}
            </button>
          </>
        }
      />
      <Modal
        open={dialog === 'saveFail'}
        onClose={() => setDialog(null)}
        tone="danger"
        icon={<CircleAlert size={22} />}
        title={t('chg.saveFailTitle')}
        desc={t('chg.saveFailDesc')}
        footer={
          <>
            <button className="btn" onClick={() => setDialog(null)}>
              {t('common.close')}
            </button>
            <button className="btn primary" onClick={approve} disabled={busy}>
              {t('chg.tryApproveAgain')}
            </button>
          </>
        }
      />
      <Modal
        open={dialog === 'success'}
        onClose={() => setDialog(null)}
        tone="success"
        icon={<CircleCheck size={22} />}
        title={t('chg.successTitle')}
        desc={t('chg.successDesc')}
        footer={
          <button className="btn primary" onClick={() => setDialog(null)}>
            {t('common.close')}
          </button>
        }
      />
    </>
  );
}
