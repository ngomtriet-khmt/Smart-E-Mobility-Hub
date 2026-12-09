import { CircleAlert, CircleCheck, Info } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { baseUI, useBaseUI, usePalette } from '../state/base-ui';

/** BaseUI.showMessage trên điện thoại: thông báo ngắn ở đầu màn hình. */
export function Toasts() {
  const { messages } = useBaseUI();
  const p = usePalette();
  const insets = useSafeAreaInsets();
  if (messages.length === 0) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, gap: 8, alignItems: 'center' }}>
      {messages.map((m) => {
        const color = m.kind === 'success' ? p.success : m.kind === 'error' ? p.danger : p.primary;
        const Icon = m.kind === 'success' ? CircleCheck : m.kind === 'error' ? CircleAlert : Info;
        return (
          <Pressable
            key={m.id}
            onPress={() => baseUI.dismiss(m.id)}
            style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: p.surface, borderRadius: 14, padding: 12, borderLeftWidth: 4, borderLeftColor: color, width: '100%', maxWidth: 456, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
          >
            <Icon size={18} color={color} />
            <Text style={{ flex: 1, color: p.text, fontSize: 14, lineHeight: 19 }}>{m.text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
