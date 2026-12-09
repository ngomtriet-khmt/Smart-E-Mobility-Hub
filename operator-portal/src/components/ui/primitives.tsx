import type { HubLoadStatus, PriorityLevel } from '@ehub/ui-common';
import { CircleAlert, CircleCheck, Info, Loader2, TriangleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useT } from '../../core/base-ui';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function Badge({ tone = 'neutral', children, plain }: { tone?: Tone; children: ReactNode; plain?: boolean }) {
  return <span className={`badge b-${tone}${plain ? ' plain' : ''}`}>{children}</span>;
}

export function Card({ children, className = '', style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <section className={`card ${className}`} style={style}>
      {children}
    </section>
  );
}

export function CardHead({ title, sub, right, icon }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card-head">
      {icon}
      <div style={{ minWidth: 0 }}>
        <h3 className="card-title">{title}</h3>
        {sub && <p className="card-sub">{sub}</p>}
      </div>
      <div className="spacer" />
      {right}
    </div>
  );
}

export function Banner({ tone, title, children, icon, action }: { tone: 'info' | 'warning' | 'danger' | 'success'; title?: ReactNode; children?: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  const Icon = tone === 'success' ? CircleCheck : tone === 'info' ? Info : tone === 'warning' ? TriangleAlert : CircleAlert;
  return (
    <div className={`banner ${tone}`}>
      {icon ?? <Icon size={18} style={{ flexShrink: 0, marginTop: 1 }} />}
      <div style={{ flex: 1 }}>
        {title && <div className="t">{title}</div>}
        {children && <div className="d">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  desc,
  icon,
  tone = 'info',
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  desc?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  children?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  const bg = { success: 'var(--success-soft)', warning: 'var(--warning-soft)', danger: 'var(--danger-soft)', info: 'var(--primary-soft)', neutral: 'var(--neutral-soft)' }[tone];
  const fg = { success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)', info: 'var(--primary)', neutral: 'var(--text-muted)' }[tone];
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          {icon && (
            <div className="modal-icon" style={{ background: bg, color: fg }}>
              {icon}
            </div>
          )}
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0, fontSize: 18 }}>{title}</h3>
            {desc && <p className="muted" style={{ margin: '6px 0 0' }}>{desc}</p>}
          </div>
          <button className="icon-btn" style={{ width: 32, height: 32, border: 'none' }} onClick={onClose} aria-label="close">
            <X size={18} />
          </button>
        </div>
        {children && <div className="modal-body">{children}</div>}
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <Loader2 size={size} className="spin" />;
}

export function Loading() {
  const t = useT();
  return (
    <div className="empty">
      <Spinner size={22} />
      <div style={{ marginTop: 8 }}>{t('common.loading')}</div>
    </div>
  );
}

export function Empty({ icon, title, desc, action }: { icon: ReactNode; title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <div className="bold" style={{ color: 'var(--text)', fontSize: 15 }}>{title}</div>
      {desc && <div style={{ maxWidth: 420, margin: '6px auto 0' }}>{desc}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

export function batteryColor(level: number): string {
  if (level < 20) return 'var(--danger)';
  if (level < 50) return 'var(--warning)';
  return 'var(--success)';
}

export function Battery({ level }: { level: number }) {
  const v = Math.round(level);
  return (
    <span className="battery">
      <span className="bar">
        <div style={{ width: `${Math.max(4, v)}%`, background: batteryColor(v) }} />
      </span>
      <span className="mono" style={{ color: v < 20 ? 'var(--danger-text)' : undefined }}>{v}%</span>
    </span>
  );
}

export function loadTone(status: HubLoadStatus, online = true): Tone {
  if (!online) return 'neutral';
  return status === 'BALANCED' ? 'success' : status === 'OVERLOAD_RISK' ? 'warning' : 'danger';
}

export function priorityTone(p: PriorityLevel): Tone {
  return p === 'URGENT' ? 'danger' : p === 'HIGH' ? 'warning' : p === 'NORMAL' ? 'info' : 'neutral';
}

export function Progress({ value, color }: { value: number; color?: string }) {
  return (
    <div className="progress">
      <div style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
    </div>
  );
}

export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="steps">
      {steps.map((s, i) => (
        <div className="row" key={s} style={{ gap: 8 }}>
          {i > 0 && <span className="step-line" />}
          <span className={`step${i === current ? ' on' : i < current ? ' done' : ''}`}>
            <span className="n">{i < current ? '✓' : i + 1}</span>
            {s}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)} type="button">
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function StatCard({
  icon,
  iconBg,
  iconColor,
  label,
  value,
  unit,
  foot,
  footTone,
  right,
}: {
  icon: ReactNode;
  iconBg: string;
  iconColor: string;
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  foot?: ReactNode;
  footTone?: Tone;
  right?: ReactNode;
}) {
  return (
    <Card className="card-pad">
      <div className="row">
        <div className="stat-label">
          <span className="stat-icon" style={{ background: iconBg, color: iconColor }}>
            {icon}
          </span>
          {label}
        </div>
        <div className="spacer" />
        {right}
      </div>
      <div className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {foot && (
        <div className="small" style={{ color: footTone ? `var(--${footTone === 'info' ? 'primary' : footTone}-text)` : 'var(--text-subtle)' }}>
          {foot}
        </div>
      )}
    </Card>
  );
}
