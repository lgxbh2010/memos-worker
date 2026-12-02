import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface ToastItem {
  id: number;
  message: string;
  kind: 'info' | 'error';
}

export const ToastStack: React.FC<{ toasts: ToastItem[] }> = ({ toasts }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind === 'error' ? 'error' : ''}`}>
          {t.kind === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
};
