import type { Language, ThemeMode } from '@ehub/ui-common';
import { CircleAlert, Eye, EyeOff, Headset, LockKeyhole, Moon, ShieldCheck, Sun, User, Zap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Seg, Spinner } from '../../components/ui/primitives';
import { baseUI, loginUI, useBaseUI, useT } from '../../core/base-ui';

/** W01 – Đăng nhập quản trị (UC09, cổng quản trị). */
export function LoginPage() {
  const t = useT();
  const { themeMode, language } = useBaseUI();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    loginUI.enterCredentials(username, password);
    const err = await loginUI.submitLogin();
    setBusy(false);
    setError(err);
    if (!err) navigate('/overview', { replace: true });
  };

  return (
    <div className="login">
      <div className="login-hero" style={{ backgroundImage: 'url(/admin-hero.jpg)' }}>
        <div className="row" style={{ gap: 10 }}>
          <div className="brand-logo">
            <Zap size={20} fill="#fff" />
          </div>
          <div>
            <div className="bold">{t('app.name')}</div>
            <div className="tiny" style={{ opacity: 0.8, letterSpacing: '0.06em' }}>{t('app.area').toUpperCase()}</div>
          </div>
        </div>
        <div style={{ maxWidth: 520 }}>
          <span className="badge plain" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', marginBottom: 14 }}>
            {t('login.heroTag')}
          </span>
          <h1 style={{ fontSize: 40, lineHeight: 1.12, margin: '0 0 12px', whiteSpace: 'pre-line', letterSpacing: '-0.02em' }}>{t('login.heroTitle')}</h1>
          <p style={{ opacity: 0.88, fontSize: 15, margin: 0 }}>{t('login.heroDesc')}</p>
        </div>
      </div>

      <div className="login-form-wrap">
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Seg<ThemeMode>
            value={themeMode}
            onChange={(m) => baseUI.switchTheme(m)}
            options={[
              { value: 'LIGHT', label: <><Sun size={14} />{t('common.light')}</> },
              { value: 'DARK', label: <><Moon size={14} />{t('common.dark')}</> },
            ]}
          />
          <Seg<Language> value={language} onChange={(l) => baseUI.changeLanguage(l)} options={[{ value: 'VI', label: 'VI' }, { value: 'EN', label: 'EN' }]} />
        </div>

        <form className="login-form" onSubmit={submit}>
          <span className="badge b-info plain" style={{ alignSelf: 'flex-start' }}>
            <ShieldCheck size={13} /> {t('login.adminPortal')}
          </span>
          <div>
            <h2 style={{ fontSize: 30, margin: '4px 0 6px', letterSpacing: '-0.02em' }}>{t('login.adminTitle')}</h2>
            <p className="muted" style={{ margin: 0 }}>{t('login.adminDesc')}</p>
          </div>

          {error && (
            <div className="banner danger">
              <CircleAlert size={18} style={{ flexShrink: 0 }} />
              <div className="t">{error}</div>
            </div>
          )}

          <label className="field">
            <span className="label">{t('login.adminId')}</span>
            <div className="input-wrap">
              <User size={17} />
              <input className={`input${error ? ' err' : ''}`} value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t('login.adminIdPh')} autoComplete="username" autoFocus />
            </div>
          </label>
          <label className="field">
            <span className="label">{t('login.password')}</span>
            <div className="input-wrap">
              <LockKeyhole size={17} />
              <input
                className={`input${error ? ' err' : ''}`}
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('login.passwordPh')}
                autoComplete="current-password"
              />
              <button type="button" className="trail" onClick={() => setShow((s) => !s)}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>
          <div className="row">
            <label className="check small">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              {t('login.remember')}
            </label>
            <div className="spacer" />
            <a className="small bold" href="#" onClick={(e) => e.preventDefault()}>{t('login.forgot')}</a>
          </div>
          <button className="btn primary lg block" disabled={busy}>
            {busy && <Spinner />}
            {t('login.adminSubmit')}
          </button>
          <div className="row small subtle" style={{ justifyContent: 'center' }}>
            <ShieldCheck size={14} /> {t('login.adminOnly')}
          </div>
          <div className="hl-box small">
            <div className="bold" style={{ marginBottom: 4 }}>{t('login.demoAccounts')}</div>
            <div className="mono subtle">admin / admin123 · operator2 / admin123</div>
          </div>
        </form>

        <div className="row small subtle" style={{ justifyContent: 'space-between' }}>
          <span>© 2026 {t('app.name')}</span>
          <span className="row" style={{ gap: 6 }}>
            <Headset size={14} /> {t('login.support')}
          </span>
        </div>
      </div>
    </div>
  );
}
