import { CheckCircle2, AlertTriangle, Info, AlertCircle, X } from 'lucide-react';
import { ToastInfo } from '../types';

interface ToastProps {
  toast: ToastInfo | null;
  onClose: () => void;
}

export function Toast({ toast, onClose }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-[var(--z-toast)] flex items-center gap-3 px-4 py-3 rounded-lg shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] backdrop-blur-xl border border-white/[0.08] bg-[var(--bg-elevated)]/95 text-[var(--text-main)] text-xs font-medium max-w-md season-shell transition-[opacity,transform] duration-200 ease-out"
    >
      {toast.type === 'error' ? (
        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
      ) : toast.type === 'warn' ? (
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
      ) : toast.type === 'info' ? (
        <Info className="w-4 h-4 text-sky-400 shrink-0" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      )}
      <span className="flex-1 leading-snug break-words">{toast.message}</span>
      <button
        type="button"
        onClick={onClose}
        className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] rounded transition-colors cursor-pointer"
        title="닫기"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
