import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { baseUI, useBaseUI } from '../../core/base-ui';

/** BaseUI.showMessage – hiển thị thông báo ngắn ở góc màn hình. */
export function Toasts() {
  const { messages } = useBaseUI();
  return (
    <div className="toasts">
      {messages.map((m) => {
        const Icon = m.kind === 'success' ? CircleCheck : m.kind === 'error' ? CircleAlert : Info;
        const color = m.kind === 'success' ? 'var(--success)' : m.kind === 'error' ? 'var(--danger)' : 'var(--primary)';
        return (
          <div key={m.id} className={`toast ${m.kind}`}>
            <Icon size={18} color={color} style={{ flexShrink: 0, marginTop: 1 }} />
            <div style={{ flex: 1 }}>{m.text}</div>
            <button className="icon-btn" style={{ width: 24, height: 24, border: 'none' }} onClick={() => baseUI.dismiss(m.id)}>
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
