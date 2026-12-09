import { router } from 'expo-router';
import { View } from 'react-native';
import { baseUI, useT } from '../state/base-ui';
import { Btn, Row } from './ui';

/**
 * Nút ở màn xác nhận đặt trước (UC04–UC06, bước 6):
 * Xác nhận (bước 7), Chỉnh sửa / Đổi (Alternative 2–3) và Hủy (Exception 4: không giữ tài nguyên, về Trang chủ).
 */
export function ConfirmActions({ confirmTitle, onConfirm, editTitle, onEdit, busy }: { confirmTitle: string; onConfirm: () => void; editTitle: string; onEdit: () => void; busy?: boolean }) {
  const t = useT();
  const cancel = () => {
    baseUI.showMessage(t('rs.cancelledFlow'), 'info');
    router.replace('/home');
  };
  return (
    <View style={{ gap: 8 }}>
      <Btn title={confirmTitle} onPress={onConfirm} loading={busy} />
      <Row gap={8}>
        <Btn small variant="secondary" title={editTitle} onPress={onEdit} disabled={busy} style={{ flex: 1 }} />
        <Btn small variant="secondary" title={t('rs.cancelFlow')} onPress={cancel} disabled={busy} style={{ flex: 1 }} />
      </Row>
    </View>
  );
}
