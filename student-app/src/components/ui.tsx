import type { Palette } from '@ehub/ui-common';
import { ChevronLeft, CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../state/base-ui';

/** Bộ thành phần giao diện dùng chung cho các màn hình sinh viên (mobile 390 px, sáng / tối). */
export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

export function toneColors(p: Palette, tone: Tone) {
  switch (tone) {
    case 'success':
      return { fg: p.successText, bg: p.successSoft, solid: p.success };
    case 'warning':
      return { fg: p.warningText, bg: p.warningSoft, solid: p.warning };
    case 'danger':
      return { fg: p.dangerText, bg: p.dangerSoft, solid: p.danger };
    case 'neutral':
      return { fg: p.textMuted, bg: p.neutralSoft, solid: p.textSubtle };
    default:
      return { fg: p.primaryText, bg: p.primarySoft, solid: p.primary };
  }
}

export const mono = { fontFamily: 'monospace' } as const;

export function T({ children, style, size = 15, weight, color, muted, subtle, center, numberOfLines, monoFont }: { children: ReactNode; style?: StyleProp<TextStyle>; size?: number; weight?: '400' | '500' | '600' | '700' | '800'; color?: string; muted?: boolean; subtle?: boolean; center?: boolean; numberOfLines?: number; monoFont?: boolean }) {
  const p = usePalette();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[{ fontSize: size, color: color ?? (muted ? p.textMuted : subtle ? p.textSubtle : p.text), fontWeight: weight ?? '400', textAlign: center ? 'center' : undefined, lineHeight: Math.round(size * 1.4) }, monoFont && mono, style]}
    >
      {children}
    </Text>
  );
}

/** Khung màn hình: nền, vùng an toàn, cuộn và thanh dưới (nếu có). */
export function Screen({ children, scroll = true, footer, bg, padded = true }: { children: ReactNode; scroll?: boolean; footer?: ReactNode; bg?: string; padded?: boolean }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const content = padded ? { padding: 16, paddingBottom: 24, gap: 14 } : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: bg ?? p.bg, paddingTop: insets.top }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        {scroll ? (
          <ScrollView contentContainerStyle={content} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, content]}>{children}</View>
        )}
        {footer && <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(12, insets.bottom), borderTopWidth: 1, borderTopColor: p.border, backgroundColor: p.surface, gap: 10 }}>{footer}</View>}
      </View>
    </View>
  );
}

export function Header({ title, subtitle, onBack, right }: { title: string; subtitle?: string; onBack?: () => void; right?: ReactNode }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 }}>
      {onBack && (
        <Pressable onPress={onBack} hitSlop={10} style={[s.iconBtn, { backgroundColor: p.surface, borderColor: p.border }]}>
          <ChevronLeft size={22} color={p.text} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        <T size={19} weight="700">{title}</T>
        {subtitle ? <T size={13} subtle>{subtitle}</T> : null}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style, onPress, selected }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; selected?: boolean }) {
  const p = usePalette();
  const base = [s.card, { backgroundColor: p.surface, borderColor: selected ? p.primary : p.border, borderWidth: selected ? 2 : 1 }, style];
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [...base, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
}

export function Btn({ title, onPress, variant = 'primary', icon, disabled, loading, small, style }: { title: string; onPress?: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: ReactNode; disabled?: boolean; loading?: boolean; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  const bg = variant === 'primary' ? p.primary : variant === 'danger' ? p.danger : variant === 'secondary' ? p.surface : 'transparent';
  const fg = variant === 'primary' || variant === 'danger' ? '#FFFFFF' : variant === 'ghost' ? p.primaryText : p.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        { height: small ? 38 : 52, backgroundColor: bg, borderColor: variant === 'secondary' ? p.borderStrong : 'transparent', opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 14 : 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'primary', dot = true }: { label: string; tone?: Tone; dot?: boolean }) {
  const p = usePalette();
  const c = toneColors(p, tone);
  return (
    <View style={[s.badge, { backgroundColor: c.bg }]}>
      {dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.solid }} />}
      <Text style={{ color: c.fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: ReactNode }) {
  const p = usePalette();
  return (
    <Pressable onPress={onPress} style={[s.chip, { borderColor: active ? p.primary : p.border, backgroundColor: active ? p.primarySoft : p.surface }]}>
      {icon}
      <Text style={{ color: active ? p.primaryText : p.textMuted, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function Banner({ tone, title, children, action }: { tone: Tone; title?: string; children?: ReactNode; action?: ReactNode }) {
  const p = usePalette();
  const c = toneColors(p, tone);
  const Icon = tone === 'success' ? CircleCheck : tone === 'danger' ? CircleAlert : tone === 'warning' ? TriangleAlert : Info;
  return (
    <View style={[s.banner, { backgroundColor: c.bg, borderColor: c.solid + '55' }]}>
      <Icon size={18} color={c.solid} />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? <Text style={{ color: c.fg, fontWeight: '700', fontSize: 14 }}>{title}</Text> : null}
        {typeof children === 'string' ? <Text style={{ color: p.textMuted, fontSize: 13, lineHeight: 18 }}>{children}</Text> : children}
        {action}
      </View>
    </View>
  );
}

export function batteryColor(p: Palette, level: number) {
  return level < 20 ? p.danger : level < 50 ? p.warning : p.success;
}

export function BatteryBar({ level, width = 60 }: { level: number; width?: number }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width, height: 7, borderRadius: 4, backgroundColor: p.neutralSoft, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(4, Math.min(100, level))}%`, height: '100%', backgroundColor: batteryColor(p, level) }} />
      </View>
      <Text style={[{ fontSize: 13, fontWeight: '700', color: level < 20 ? p.dangerText : p.text }, mono]}>{Math.round(level)}%</Text>
    </View>
  );
}

export function Row({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function KV({ label, value, valueMono }: { label: string; value: ReactNode; valueMono?: boolean }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.border }}>
      <Text style={{ color: p.textSubtle, fontSize: 14 }}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={[{ color: p.text, fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'right' }, valueMono && mono]}>{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

export function IconCircle({ children, tone = 'primary', size = 44 }: { children: ReactNode; tone?: Tone; size?: number }) {
  const p = usePalette();
  return <View style={{ width: size, height: size, borderRadius: size / 2.8, backgroundColor: toneColors(p, tone).bg, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}

export function Input(props: TextInputProps & { icon?: ReactNode; error?: boolean; trailing?: ReactNode }) {
  const p = usePalette();
  const { icon, error, trailing, style, ...rest } = props;
  return (
    <View style={[s.input, { borderColor: error ? p.danger : p.borderStrong, backgroundColor: p.surface }]}>
      {icon}
      <TextInput placeholderTextColor={p.textSubtle} style={[{ flex: 1, color: p.text, fontSize: 15, paddingVertical: 0 }, style]} {...rest} />
      {trailing}
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  const p = usePalette();
  return (
    <View style={{ padding: 40, alignItems: 'center', gap: 10 }}>
      <ActivityIndicator color={p.primary} size="large" />
      {label ? <T muted>{label}</T> : null}
    </View>
  );
}

/** Kết quả một bước (thành công / lỗi) với biểu tượng lớn ở giữa. */
export function ResultHero({ tone, icon, title, subtitle }: { tone: Tone; icon: ReactNode; title: string; subtitle?: string }) {
  const p = usePalette();
  const c = toneColors(p, tone);
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 12 }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: c.solid, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      </View>
      <T size={22} weight="800" center>{title}</T>
      {subtitle ? <T muted center>{subtitle}</T> : null}
    </View>
  );
}

export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: p.overlay, justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable onPress={() => undefined} style={{ backgroundColor: p.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: Math.max(20, insets.bottom + 8), gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
          <Row>
            <T size={18} weight="700" style={{ flex: 1 }}>{title}</T>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={22} color={p.textSubtle} />
            </Pressable>
          </Row>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function SectionTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <Row style={{ marginTop: 4 }}>
      <View style={{ flex: 1 }}>
        <T size={16} weight="700">{title}</T>
        {subtitle ? <T size={12.5} subtle>{subtitle}</T> : null}
      </View>
      {right}
    </Row>
  );
}

export function Steps({ steps, current }: { steps: string[]; current: number }) {
  const p = usePalette();
  return (
    <Row gap={6}>
      {steps.map((label, i) => (
        <View key={label} style={{ flex: 1, gap: 4 }}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= current ? p.primary : p.border }} />
          <Text style={{ fontSize: 11.5, fontWeight: '600', color: i <= current ? p.primaryText : p.textSubtle }}>{label}</Text>
        </View>
      ))}
    </Row>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 18, padding: 14, gap: 8 },
  btn: { borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, borderWidth: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  banner: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, alignItems: 'flex-start' },
  iconBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14 },
});
