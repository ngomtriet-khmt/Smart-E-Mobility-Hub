import { useRouter } from 'expo-router';
import { CircleUserRound, House, Map as MapIcon, ScanLine } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette, useT } from '../state/base-ui';

export type TabKey = 'home' | 'trips' | 'account';

/** Thanh điều hướng dưới: Trang chủ · Quét QR · Bản đồ & chuyến đi · Tài khoản. */
export function TabBar({ active }: { active: TabKey }) {
  const p = usePalette();
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const items = [
    { key: 'home' as const, label: t('st.tab.home'), Icon: House, href: '/home' as const },
    { key: 'trips' as const, label: t('st.tab.trips'), Icon: MapIcon, href: '/trips' as const },
    { key: 'account' as const, label: t('st.tab.account'), Icon: CircleUserRound, href: '/account' as const },
  ];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: p.surface, borderTopWidth: 1, borderTopColor: p.border, paddingTop: 8, paddingBottom: Math.max(10, insets.bottom), paddingHorizontal: 8 }}>
      {items.slice(0, 1).map((it) => (
        <TabItem key={it.key} label={it.label} Icon={it.Icon} active={active === it.key} onPress={() => router.replace(it.href)} />
      ))}
      <Pressable onPress={() => router.push('/pickup')} style={{ flex: 1, alignItems: 'center' }}>
        <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center', marginTop: -26, shadowColor: p.primary, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
          <ScanLine size={26} color="#fff" />
        </View>
        <Text style={{ fontSize: 11, color: p.textSubtle, fontWeight: '600', marginTop: 3 }}>QR</Text>
      </Pressable>
      {items.slice(1).map((it) => (
        <TabItem key={it.key} label={it.label} Icon={it.Icon} active={active === it.key} onPress={() => router.replace(it.href)} />
      ))}
    </View>
  );
}

function TabItem({ label, Icon, active, onPress }: { label: string; Icon: typeof House; active: boolean; onPress: () => void }) {
  const p = usePalette();
  const color = active ? p.primary : p.textSubtle;
  return (
    <Pressable onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
      <Icon size={23} color={color} />
      <Text numberOfLines={1} style={{ fontSize: 11, color, fontWeight: active ? '700' : '600' }}>{label}</Text>
    </Pressable>
  );
}
