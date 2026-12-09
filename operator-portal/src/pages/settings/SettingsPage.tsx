import type { Language, ThemeMode } from '@ehub/ui-common';
import { Cpu, Database, Lightbulb, Moon, Palette, RotateCcw, SquareParking, Sun, WifiOff, Zap } from 'lucide-react';
import { useState } from 'react';
import { operatorApi } from '../../api/operator-api';
import { Badge, Card, CardHead, Loading, Seg } from '../../components/ui/primitives';
import { baseUI, useBaseUI, useT } from '../../core/base-ui';
import { useAction, useAsync } from '../../core/use-async';
import { useRealtime } from '../../realtime/socket';

const RECIPES_VI = [
  'UC11 Exception 1: bật "Ngắt dữ liệu IoT" → Tổng quan hiện banner mất kết nối, giữ số liệu lần cập nhật cuối.',
  'UC13 + UC15: dữ liệu mẫu có KTX khu A thiếu xe và KTX khu B gần đầy → Điều phối → Tạo từ gợi ý.',
  'UC14 Alt 3: tạo sự cố CS-01 (Hub Metro) loại "Cổng sạc ngừng hoạt động" → xử lý → lịch sạc bị đánh dấu cần điều chỉnh.',
  'UC14 Alt 4: tiêm lỗi bền "GW-H03" → sau ~2 giây có sự cố mất kết nối IoT → Kiểm tra lại kết nối (gỡ lỗi trước để khôi phục).',
  'UC07 Exception: "Lỗi N lệnh kế tiếp" cho LK-<mã xe> (ví dụ LK-EV-012) với N = 2 → mở khóa thất bại.',
  'UC08 Exception 3: "Lấp đầy" Hub trả xe trước khi sinh viên bấm Trả xe.',
  'UC16 Exception 3: bật "Mô phỏng lỗi lưu lịch" rồi phê duyệt lịch sạc.',
];
const RECIPES_EN = [
  'UC11 Exception 1: enable "Disconnect IoT data" → Overview shows the lost-connection banner and keeps the last values.',
  'UC13 + UC15: seed data has KTX A short of vehicles and KTX B nearly full → Dispatch → Create from suggestion.',
  'UC14 Alt 3: record incident CS-01 (Metro Hub) as "Charger out of service" → handle → charging schedule flagged.',
  'UC14 Alt 4: inject persistent fault "GW-H03" → an IoT incident appears after ~2 s → Re-check connection (clear fault first to restore).',
  'UC07 Exception: "Fail next N commands" for LK-<vehicle> (e.g. LK-EV-012) with N = 2 → unlock fails.',
  'UC08 Exception 3: "Fill" the return Hub before the student taps Return.',
  'UC16 Exception 3: enable "Simulate schedule save failure", then approve the charging schedule.',
];

/** Cài đặt (UC10) và bảng điều khiển bộ giả lập IoT phục vụ demo các luồng ngoại lệ. */
export function SettingsPage() {
  const t = useT();
  const { themeMode, language } = useBaseUI();
  const demo = useAsync(() => operatorApi.demoState(), []);
  const overview = useAsync(() => operatorApi.overview(), []);
  const { busy, run } = useAction();
  const [deviceId, setDeviceId] = useState('');
  const [failNext, setFailNext] = useState(2);

  useRealtime(['demo:reset'], () => void demo.reload(), 1000);

  if (!demo.data) return <Loading />;
  const s = demo.data;
  const act = (fn: () => Promise<unknown>) =>
    run(async () => {
      await fn();
      await demo.reload();
    });

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('set.title')}</h1>
          <p className="page-desc">{t('set.desc')}</p>
        </div>
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="col" style={{ gap: 16 }}>
          <Card>
            <CardHead title={t('set.preferences')} icon={<Palette size={18} color="var(--primary)" />} />
            <div className="card-pad col" style={{ gap: 14 }}>
              <div className="row">
                <span className="bold">{t('common.theme')}</span>
                <div className="spacer" />
                <Seg<ThemeMode>
                  value={themeMode}
                  onChange={(m) => baseUI.switchTheme(m)}
                  options={[
                    { value: 'LIGHT', label: <><Sun size={14} />{t('common.light')}</> },
                    { value: 'DARK', label: <><Moon size={14} />{t('common.dark')}</> },
                  ]}
                />
              </div>
              <div className="row">
                <span className="bold">{t('common.language')}</span>
                <div className="spacer" />
                <Seg<Language>
                  value={language}
                  onChange={(l) => baseUI.changeLanguage(l)}
                  options={[
                    { value: 'VI', label: t('common.vietnamese') },
                    { value: 'EN', label: t('common.english') },
                  ]}
                />
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title={t('set.recipes')} icon={<Lightbulb size={18} color="var(--warning)" />} />
            <ol className="small" style={{ margin: 0, padding: '14px 20px 16px 38px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(language === 'EN' ? RECIPES_EN : RECIPES_VI).map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
          </Card>

          <Card>
            <CardHead title={t('set.reset')} sub={t('set.resetDesc')} icon={<Database size={18} color="var(--danger)" />} />
            <div className="card-pad">
              <button
                className="btn danger"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await operatorApi.demoReset();
                    baseUI.showMessage(t('set.resetDone'), 'success');
                  })
                }
              >
                <RotateCcw size={16} />
                {t('set.reset')}
              </button>
            </div>
          </Card>
        </div>

        <div className="col" style={{ gap: 16 }}>
          <Card>
            <CardHead title={t('set.simulator')} sub={t('set.simulatorDesc')} icon={<Cpu size={18} color="var(--primary)" />} />
            <div className="card-pad col" style={{ gap: 12 }}>
              <label className="check">
                <input type="checkbox" checked={s.iot.disconnected} disabled={busy} onChange={(e) => act(() => operatorApi.demoDisconnect(e.target.checked))} />
                <WifiOff size={16} /> {t('set.disconnect')}
              </label>
              <label className="check">
                <input type="checkbox" checked={s.iot.paused} disabled={busy} onChange={(e) => act(() => operatorApi.demoPause(e.target.checked))} />
                {t('set.pause')}
              </label>
              <label className="check">
                <input type="checkbox" checked={s.chargingSaveFailure} disabled={busy} onChange={(e) => act(() => operatorApi.demoSaveFailure(e.target.checked))} />
                <Zap size={16} /> {t('set.saveFail')}
              </label>

              <div className="divider" />
              <div className="bold">{t('set.deviceFault')}</div>
              <label className="field">
                <span className="small muted">{t('set.deviceId')}</span>
                <input className="input mono" value={deviceId} onChange={(e) => setDeviceId(e.target.value.toUpperCase())} placeholder="EV-012 · LK-EV-012 · GW-H03" />
              </label>
              <div className="row wrap">
                <button className="btn" disabled={busy || !deviceId} onClick={() => act(() => operatorApi.demoFault(deviceId))}>
                  {t('set.inject')}
                </button>
                <input className="input mono" type="number" min={1} max={5} value={failNext} onChange={(e) => setFailNext(Number(e.target.value))} style={{ width: 64 }} />
                <button className="btn" disabled={busy || !deviceId} onClick={() => act(() => operatorApi.demoFault(deviceId, failNext))}>
                  {t('set.failNext', { n: failNext })}
                </button>
              </div>
              <div>
                <div className="small muted" style={{ marginBottom: 6 }}>{t('set.faulty')}</div>
                <div className="row wrap" style={{ gap: 6 }}>
                  {s.iot.faultyDeviceIds.length === 0 && Object.keys(s.iot.failNextCommands).length === 0 && <span className="small subtle">{t('common.none')}</span>}
                  {s.iot.faultyDeviceIds.map((id) => (
                    <button key={id} className="chip on" onClick={() => act(() => operatorApi.demoClearFault(id))} title={t('set.clear')}>
                      <span className="mono">{id}</span> ✕
                    </button>
                  ))}
                  {Object.entries(s.iot.failNextCommands).map(([id, n]) => (
                    <button key={id} className="chip" onClick={() => act(() => operatorApi.demoClearFault(id))} title={t('set.clear')}>
                      <span className="mono">{id}</span> ×{n} ✕
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title={t('set.hubFill')} icon={<SquareParking size={18} color="var(--warning)" />} />
            <table className="table">
              <tbody>
                {overview.data?.hubs.map((h) => {
                  const filled = s.filledHubs.includes(h.hubId);
                  return (
                    <tr key={h.hubId}>
                      <td>
                        <div className="bold small">{h.name}</div>
                        <div className="tiny subtle">
                          {t('common.slots', { n: h.freeParkingSlots })} / {h.totalCapacity}
                        </div>
                      </td>
                      <td>{filled && <Badge tone="warning">{t('slotStatus.OCCUPIED')}</Badge>}</td>
                      <td className="num">
                        <button
                          className={`btn sm${filled ? '' : ' primary'}`}
                          disabled={busy}
                          onClick={() =>
                            act(async () => {
                              await operatorApi.demoFillHub(h.hubId, !filled);
                              await overview.reload();
                            })
                          }
                        >
                          {filled ? t('set.release') : t('set.fill')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </>
  );
}
