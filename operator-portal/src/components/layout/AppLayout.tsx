import { formatTime, initials, type Language, type ThemeMode } from '@ehub/ui-common';
import {
  Bell,
  CalendarCheck,
  ChevronRight,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Truck,
  WifiOff,
  Wrench,
  Zap,
  Building2,
  RadioTower,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { operatorApi, type OverviewData } from '../../api/operator-api';
import { baseUI, useBaseUI, useT } from '../../core/base-ui';
import { useAsync } from '../../core/use-async';
import { disconnectRealtime, useRealtime } from '../../realtime/socket';
import { Modal, Seg } from '../ui/primitives';

const NAV = [
  { to: '/overview', key: 'op.nav.overview', icon: LayoutGrid },
  { to: '/incidents', key: 'op.nav.incidents', icon: Wrench, badge: 'incidents' as const },
  { to: '/hubs', key: 'op.nav.hubs', icon: Building2 },
  { to: '/dispatch', key: 'op.nav.dispatch', icon: Truck, badge: 'alerts' as const },
  { to: '/charging', key: 'op.nav.charging', icon: Zap },
  { to: '/simulation', key: 'op.nav.simulation', icon: Sparkles },
];

/** Khung OperatorWebUI: thanh bên, thanh trên (đổi giao diện, ngôn ngữ, thông báo) và vùng nội dung. */
export function AppLayout({ children }: { children: ReactNode }) {
  const t = useT();
  const { currentUser, themeMode, language } = useBaseUI();
  const navigate = useNavigate();
  const location = useLocation();
  const overview = useAsync(() => operatorApi.overview(), []);
  const notifications = useAsync(() => operatorApi.notifications(), []);
  const [showNotif, setShowNotif] = useState(false);
  // Màn hình hẹp (điện thoại): thanh bên ẩn thành ngăn kéo, mở bằng nút menu
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => setNavOpen(false), [location.pathname]);

  useRealtime(['network:update', 'alerts:update', 'incidents:update', 'demo:reset'], () => void overview.reload(), 3000);
  useRealtime(['notification:sent'], () => void notifications.reload(), 1500);

  const o: OverviewData | null = overview.data;
  const current = NAV.find((n) => location.pathname.startsWith(n.to));
  const pageTitle = current ? t(current.key) : location.pathname.startsWith('/settings') ? t('op.nav.settings') : '';
  const badges = { incidents: o?.incidents.filter((i) => i.status === 'OPEN').length ?? 0, alerts: o?.alerts.filter((a) => a.status === 'OPEN' && a.type !== 'IOT_DISCONNECTED').length ?? 0 };

  const logout = async () => {
    await baseUI.logout();
    disconnectRealtime();
    navigate('/login');
  };

  return (
    <div className="shell">
      {navOpen && <div className="nav-backdrop" onClick={() => setNavOpen(false)} />}
      <aside className={`sidebar${navOpen ? ' open' : ''}`}>
        <div className="brand">
          <div className="brand-logo">
            <Zap size={20} fill="#fff" />
          </div>
          <div>
            <div className="brand-name">{t('app.short')}</div>
            <div className="brand-sub">{t('app.sub')}</div>
          </div>
        </div>

        <div className="network-card">
          <div className="tiny subtle bold" style={{ letterSpacing: '0.06em', textTransform: 'uppercase' }}>{t('op.network')}</div>
          <div className="row" style={{ marginTop: 4 }}>
            <RadioTower size={15} color="var(--primary)" />
            <span className="bold small">{t('app.area')}</span>
          </div>
          {o && <div className="tiny subtle" style={{ marginTop: 2 }}>{t('common.vehicles', { n: o.totals.fleet })} · {o.totals.hubs} Hub</div>}
        </div>

        <nav className="col" style={{ gap: 2 }}>
          <div className="nav-section">{t('op.section')}</div>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} onClick={() => setNavOpen(false)} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <n.icon size={18} />
              {t(n.key)}
              {n.badge && badges[n.badge] > 0 && <span className="nav-badge">{badges[n.badge]}</span>}
            </NavLink>
          ))}
          <NavLink to="/settings" onClick={() => setNavOpen(false)} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            <Settings size={18} />
            {t('op.nav.settings')}
          </NavLink>
        </nav>

        <div className="conn-card" style={o && !o.iotConnected ? { borderColor: 'var(--danger)', background: 'var(--danger-soft)' } : undefined}>
          <div className="row small bold" style={{ color: o && !o.iotConnected ? 'var(--danger-text)' : 'var(--success-text)' }}>
            {o && !o.iotConnected ? <WifiOff size={15} /> : <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }} />}
            {o && !o.iotConnected ? t('op.conn.lost') : t('op.conn.ok')}
          </div>
          {o && (
            <div className="tiny subtle" style={{ marginTop: 4 }}>
              {o.iotConnected ? t('op.conn.detail', { online: o.totals.onlineHubs, total: o.totals.hubs }) : t('op.conn.lastSync', { time: formatTime(o.lastSyncAt, true) })}
            </div>
          )}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setNavOpen(true)} title="Menu" aria-label="Menu">
            <Menu size={18} />
          </button>
          <div className="crumbs">
            <span className="crumb-root">{t('op.root')}</span>
            <ChevronRight size={14} className="crumb-root" />
            <b>{pageTitle}</b>
          </div>
          <div className="spacer" />
          <div className="searchbox">
            <Search size={16} />
            <input placeholder={t('op.searchPh')} />
          </div>
          <Seg<ThemeMode>
            value={themeMode}
            onChange={(m) => baseUI.switchTheme(m)}
            options={[
              { value: 'LIGHT', label: <><Sun size={14} /><span className="seg-label">{t('common.light')}</span></> },
              { value: 'DARK', label: <><Moon size={14} /><span className="seg-label">{t('common.dark')}</span></> },
            ]}
          />
          <Seg<Language>
            value={language}
            onChange={(l) => baseUI.changeLanguage(l)}
            options={[
              { value: 'VI', label: 'VI' },
              { value: 'EN', label: 'EN' },
            ]}
          />
          <button className="icon-btn" onClick={() => { setShowNotif(true); void notifications.reload(); }} title={t('op.notifications')}>
            <Bell size={18} />
            {(notifications.data?.length ?? 0) > 0 && <span className="dot" />}
          </button>
          <div className="row" style={{ gap: 10 }}>
            <div className="avatar">{initials(currentUser?.fullName ?? 'Admin')}</div>
            <div className="user">
              <div className="bold small">{currentUser?.fullName}</div>
              <div className="tiny subtle">{t('op.role')} · {currentUser?.operatorCode}</div>
            </div>
          </div>
          <button className="icon-btn" onClick={logout} title={t('common.logout')}>
            <LogOut size={17} />
          </button>
        </header>
        <main className="content">{children}</main>
      </div>

      <Modal open={showNotif} onClose={() => setShowNotif(false)} title={t('op.notifications')} icon={<Bell size={20} />}>
        {(notifications.data ?? []).length === 0 ? (
          <div className="muted">{t('op.noNotifications')}</div>
        ) : (
          <div className="col" style={{ gap: 10 }}>
            {notifications.data!.map((n, i) => (
              <div key={i} className="hl-box">
                <div className="row tiny subtle">
                  <CalendarCheck size={13} />
                  <span className="mono">{formatTime(n.at, true)}</span>· {n.channel} → {n.recipient}
                </div>
                <div className="small" style={{ marginTop: 4 }}>{n.content}</div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
