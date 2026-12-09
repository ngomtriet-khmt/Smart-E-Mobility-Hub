import { ApiError, formatDate, formatTime, type IncidentFaultType, type IncidentStatus, type ResourceType } from '@ehub/ui-common';
import { CircleAlert, CircleCheck, Plus, Search, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { operatorApi } from '../../api/operator-api';
import { Badge, Card, Empty, Loading, Modal, Spinner, priorityTone } from '../../components/ui/primitives';
import { baseUI, useT } from '../../core/base-ui';
import { useAction, useAsync } from '../../core/use-async';
import { useRealtime } from '../../realtime/socket';

const FAULTS: IncidentFaultType[] = ['VEHICLE_DAMAGE', 'CHARGER_FAILURE', 'LOCK_UNLOCK_FAILURE', 'IOT_CONNECTION_LOSS'];

/** W26 – Danh sách sự cố (UC14 bước 1–2, Alt 1 Không có sự cố, Alt 2 Ghi nhận thủ công). */
export function IncidentsPage() {
  const t = useT();
  const navigate = useNavigate();
  const incidents = useAsync(() => operatorApi.incidents(), []);
  const overview = useAsync(() => operatorApi.overview(), []);
  const [tab, setTab] = useState<IncidentStatus>('OPEN');
  const [query, setQuery] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<IncidentFaultType | 'ALL'>('ALL');
  const [creating, setCreating] = useState(false);

  useRealtime(['incidents:update', 'demo:reset'], () => void incidents.reload(), 1500);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (incidents.data ?? []).filter(
      (i) =>
        i.status === tab &&
        (hubFilter === 'ALL' || i.hub?.hubId === hubFilter) &&
        (typeFilter === 'ALL' || i.faultType === typeFilter) &&
        (!q || `${i.incidentId} ${i.resourceId} ${i.description} ${i.hub?.name}`.toLowerCase().includes(q)),
    );
  }, [incidents.data, tab, query, hubFilter, typeFilter]);

  if (!incidents.data) return <Loading />;
  const countOf = (s: IncidentStatus) => incidents.data!.filter((i) => i.status === s).length;
  const hubName = hubFilter === 'ALL' ? t('inc.all') : overview.data?.hubs.find((h) => h.hubId === hubFilter)?.name ?? hubFilter;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('inc.title')}</h1>
          <p className="page-desc">{t('inc.desc')}</p>
        </div>
        <div className="spacer" />
        <button className="btn primary" onClick={() => setCreating(true)}>
          <Plus size={16} />
          {t('inc.new').replace('+ ', '')}
        </button>
      </div>

      <Card>
        <div className="tabs">
          {(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as IncidentStatus[]).map((s) => (
            <button key={s} className={`tab${tab === s ? ' on' : ''}`} onClick={() => setTab(s)}>
              {t(`inc.tab.${s}`)} <span className="count">{countOf(s)}</span>
            </button>
          ))}
        </div>
        <div className="row wrap" style={{ padding: '12px 16px', gap: 10, borderBottom: '1px solid var(--border)' }}>
          <div className="searchbox" style={{ width: 320 }}>
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('inc.searchPh')} />
          </div>
          <select className="select" style={{ width: 230, height: 38 }} value={hubFilter} onChange={(e) => setHubFilter(e.target.value)}>
            <option value="ALL">{t('inc.hubFilter', { v: t('inc.all') })}</option>
            {overview.data?.hubs.map((h) => (
              <option key={h.hubId} value={h.hubId}>
                {t('inc.hubFilter', { v: h.name })}
              </option>
            ))}
          </select>
          <select className="select" style={{ width: 250, height: 38 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as IncidentFaultType | 'ALL')}>
            <option value="ALL">{t('inc.typeFilter', { v: t('inc.all') })}</option>
            {FAULTS.map((f) => (
              <option key={f} value={f}>
                {t('inc.typeFilter', { v: t(`fault.${f}`) })}
              </option>
            ))}
          </select>
          <div className="spacer" />
          <span className="small subtle">{hubName !== t('inc.all') ? hubName : ''}</span>
        </div>

        {list.length === 0 ? (
          <Empty
            icon={<CircleCheck size={26} />}
            title={tab === 'OPEN' ? t('inc.emptyTitle') : t('common.none')}
            desc={tab === 'OPEN' ? t('inc.emptyDesc') : undefined}
            action={
              tab === 'OPEN' && (
                <button className="btn" onClick={() => setCreating(true)}>
                  <Plus size={16} />
                  {t('inc.new').replace('+ ', '')}
                </button>
              )
            }
          />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t('inc.col.code')}</th>
                <th>{t('inc.col.incident')}</th>
                <th>{t('inc.col.hub')}</th>
                <th>{t('inc.col.source')}</th>
                <th>{t('inc.col.priority')}</th>
                <th>{t('inc.col.status')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((i) => (
                <tr key={i.incidentId} className="clickable" onClick={() => navigate(`/incidents/${i.incidentId}`)}>
                  <td>
                    <div className="mono bold">{i.incidentId}</div>
                    <div className="tiny subtle mono">
                      {formatTime(i.createdAt)} · {formatDate(i.createdAt)}
                    </div>
                  </td>
                  <td>
                    <div className="bold">{t(`fault.${i.faultType}`)}</div>
                    <div className="tiny subtle">
                      <span className="mono">{i.resourceId}</span> · {t(`resource.${i.resourceType}`)}
                    </div>
                  </td>
                  <td>{i.hub?.name ?? '—'}</td>
                  <td className="small muted" style={{ maxWidth: 220 }}>{i.reportedBy}</td>
                  <td>
                    <Badge tone={priorityTone(i.priority)}>{t(`priority.${i.priority}`)}</Badge>
                  </td>
                  <td>
                    <Badge tone={i.status === 'OPEN' ? 'danger' : i.status === 'IN_PROGRESS' ? 'info' : 'success'}>{t(`incidentStatus.${i.status}`)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="card-foot small subtle">{t('inc.showing', { n: list.length })}</div>
      </Card>

      <NewIncidentModal
        open={creating}
        hubs={overview.data?.hubs.map((h) => ({ hubId: h.hubId, name: h.name })) ?? []}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          void incidents.reload();
          navigate(`/incidents/${id}`);
        }}
      />
    </>
  );
}

/** W30/W31 – Ghi nhận sự cố mới (UC14 Alt 2), kèm báo lỗi dữ liệu không hợp lệ (Exception 1). */
function NewIncidentModal({ open, hubs, onClose, onCreated }: { open: boolean; hubs: { hubId: string; name: string }[]; onClose: () => void; onCreated: (id: string) => void }) {
  const t = useT();
  const [hubId, setHubId] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('SHARED_VEHICLE');
  const [resourceId, setResourceId] = useState('');
  const [faultType, setFaultType] = useState<IncidentFaultType>('VEHICLE_DAMAGE');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const { busy, run } = useAction();

  const submit = () =>
    run(
      async () => {
        setFieldErrors({});
        setErrors([]);
        const created = await operatorApi.createIncident({ hubId: hubId || hubs[0]?.hubId, resourceId, resourceType, faultType, description });
        baseUI.showMessage(`${created.incidentId} · ${t(`fault.${created.faultType}`)}`, 'success');
        setResourceId('');
        setDescription('');
        onCreated(created.incidentId);
      },
      (err) => {
        if (err instanceof ApiError && err.code === 'VALIDATION_FAILED') {
          const d = (err.details ?? {}) as { errors?: string[]; fields?: Record<string, string> };
          setErrors(d.errors ?? [err.message]);
          setFieldErrors(d.fields ?? {});
          return true;
        }
      },
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('inc.newTitle')}
      desc={t('inc.newDesc')}
      icon={<Wrench size={20} />}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn primary" onClick={submit} disabled={busy}>
            {busy && <Spinner />}
            {t('inc.create')}
          </button>
        </>
      }
    >
      <div className="col" style={{ gap: 14 }}>
        {errors.length > 0 && (
          <div className="banner danger">
            <CircleAlert size={18} style={{ flexShrink: 0 }} />
            <div>
              <div className="t">{t('inc.invalidTitle')}</div>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {errors.map((e) => (
                  <li key={e} className="small">
                    {e}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <label className="field">
          <span className="label">Hub *</span>
          <select className={`select${fieldErrors.hubId ? ' err' : ''}`} value={hubId || hubs[0]?.hubId} onChange={(e) => setHubId(e.target.value)}>
            {hubs.map((h) => (
              <option key={h.hubId} value={h.hubId}>
                {h.name} ({h.hubId})
              </option>
            ))}
          </select>
        </label>
        <div className="grid g2" style={{ gap: 12 }}>
          <label className="field">
            <span className="label">{t('inc.resourceType')}</span>
            <select
              className="select"
              value={resourceType}
              onChange={(e) => {
                const v = e.target.value as ResourceType;
                setResourceType(v);
                setFaultType(v === 'CHARGING_POINT' ? 'CHARGER_FAILURE' : 'VEHICLE_DAMAGE');
              }}
            >
              <option value="SHARED_VEHICLE">{t('resource.SHARED_VEHICLE')}</option>
              <option value="CHARGING_POINT">{t('resource.CHARGING_POINT')}</option>
            </select>
          </label>
          <label className="field">
            <span className="label">{t('inc.faultType')}</span>
            <select className={`select${fieldErrors.faultType ? ' err' : ''}`} value={faultType} onChange={(e) => setFaultType(e.target.value as IncidentFaultType)}>
              {FAULTS.map((f) => (
                <option key={f} value={f}>
                  {t(`fault.${f}`)}
                </option>
              ))}
            </select>
            {fieldErrors.faultType && <span className="field-err">{fieldErrors.faultType}</span>}
          </label>
        </div>
        <label className="field">
          <span className="label">{t('inc.resourceId')}</span>
          <input className={`input mono${fieldErrors.resourceId ? ' err' : ''}`} value={resourceId} onChange={(e) => setResourceId(e.target.value)} placeholder={t('inc.resourceIdPh')} />
          {fieldErrors.resourceId && <span className="field-err">{fieldErrors.resourceId}</span>}
        </label>
        <label className="field">
          <span className="label">{t('inc.description')} *</span>
          <textarea className={`textarea${fieldErrors.description ? ' err' : ''}`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('inc.descriptionPh')} />
          {fieldErrors.description && <span className="field-err">{fieldErrors.description}</span>}
        </label>
      </div>
    </Modal>
  );
}
