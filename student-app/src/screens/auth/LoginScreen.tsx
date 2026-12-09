import type { Language, ThemeMode } from '@ehub/ui-common';
import { Eye, EyeOff, LockKeyhole, Mail, Moon, ShieldCheck, Sun, Zap } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { API_BASE_URL } from '../../api/config';
import { Banner, Btn, Input, Row, Screen, T } from '../../components/ui';
import { baseUI, loginUI, useBaseUI, usePalette, useT } from '../../state/base-ui';

/** S01 – Đăng nhập sinh viên (UC09, cổng sinh viên). */
export function LoginScreen() {
  const t = useT();
  const p = usePalette();
  const { themeMode, language } = useBaseUI();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    loginUI.enterCredentials(username, password);
    setError(await loginUI.submitLogin());
    setBusy(false);
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Zap size={20} color="#fff" fill="#fff" />
          </View>
          <View>
            <T size={14} weight="800">{t('app.short')}</T>
            <T size={10.5} subtle weight="600">{t('app.sub')}</T>
          </View>
        </Row>
        <Row gap={6}>
          <Toggle<ThemeMode> value={themeMode} options={[{ v: 'LIGHT', node: <Sun size={15} color={themeMode === 'LIGHT' ? p.text : p.textSubtle} /> }, { v: 'DARK', node: <Moon size={15} color={themeMode === 'DARK' ? p.text : p.textSubtle} /> }]} onChange={(m) => baseUI.switchTheme(m)} />
          <Toggle<Language> value={language} options={[{ v: 'VI', node: <T size={12} weight="700">VI</T> }, { v: 'EN', node: <T size={12} weight="700">EN</T> }]} onChange={(l) => baseUI.changeLanguage(l)} />
        </Row>
      </Row>

      <View style={{ borderRadius: 24, backgroundColor: p.primarySoft, alignItems: 'center', paddingTop: 18, overflow: 'hidden' }}>
        <Image source={require('../../../assets/bike.png')} style={{ width: 230, height: 150 }} resizeMode="contain" />
        <T size={12.5} color={p.primaryText} weight="600" style={{ paddingVertical: 10 }}>{t('login.studentTagline')}</T>
      </View>

      <View style={{ gap: 4 }}>
        <T size={28} weight="800">{t('login.studentTitle')}</T>
        <T muted>{t('login.studentDesc')}</T>
      </View>

      {error && <Banner tone="danger" title={error} />}

      <View style={{ gap: 6 }}>
        <T size={13.5} weight="600">{t('login.studentId')}</T>
        <Input icon={<Mail size={18} color={p.textSubtle} />} value={username} onChangeText={setUsername} placeholder={t('login.studentIdPh')} autoCapitalize="none" autoCorrect={false} error={!!error} />
      </View>
      <View style={{ gap: 6 }}>
        <T size={13.5} weight="600">{t('login.password')}</T>
        <Input
          icon={<LockKeyhole size={18} color={p.textSubtle} />}
          value={password}
          onChangeText={setPassword}
          placeholder={t('login.passwordPh')}
          secureTextEntry={!show}
          onSubmitEditing={submit}
          error={!!error}
          trailing={
            <Pressable onPress={() => setShow((s) => !s)} hitSlop={10}>
              {show ? <EyeOff size={18} color={p.textSubtle} /> : <Eye size={18} color={p.textSubtle} />}
            </Pressable>
          }
        />
      </View>
      <Row style={{ justifyContent: 'flex-end' }}>
        <T size={13} weight="700" color={p.primaryText}>{t('login.forgot')}</T>
      </Row>
      <Btn title={t('login.studentSubmit')} onPress={submit} loading={busy} />
      <T size={12.5} subtle center>{t('login.studentNote')}</T>
      <Row style={{ justifyContent: 'center' }} gap={6}>
        <ShieldCheck size={14} color={p.success} />
        <T size={12} subtle>{t('login.secure')}</T>
      </Row>
      <View style={{ borderWidth: 1, borderColor: p.border, borderRadius: 14, padding: 12, gap: 4, backgroundColor: p.surface }}>
        <T size={12.5} weight="700">{t('login.demoAccounts')}</T>
        <T size={12} subtle monoFont>minh.nguyen · an.le · bao.tran / 123456</T>
        <T size={11} subtle monoFont>{t('login.serverUrl')}: {API_BASE_URL}</T>
      </View>
    </Screen>
  );
}

function Toggle<V extends string>({ value, options, onChange }: { value: V; options: { v: V; node: React.ReactNode }[]; onChange: (v: V) => void }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: p.border, borderRadius: 10, padding: 3, backgroundColor: p.surfaceAlt }}>
      {options.map((o) => (
        <Pressable key={o.v} onPress={() => onChange(o.v)} style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, backgroundColor: o.v === value ? p.surface : 'transparent' }}>
          {o.node}
        </Pressable>
      ))}
    </View>
  );
}
