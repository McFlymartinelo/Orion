import { X } from 'lucide-react';
import useToastStore from '../store/useToastStore';

const TONE_CLASSES = {
  info: 'border-border bg-surface-2 text-text',
  success: 'border-emerald-400/40 bg-[#12291f] text-emerald-100',
  warning: 'border-[#f5b45366] bg-[#2a2113] text-[#f5d19b]',
};

/**
 * Affichage global des toasts (coin bas, au-dessus de la barre mobile).
 * @param {{variant?: 'default'|'mobile'}} props
 */
export default function ToastHost({ variant = 'default' }) {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  const act = useToastStore((s) => s.act);
  if (!toasts.length) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`orion-toasts pointer-events-none fixed inset-x-0 z-[140] flex flex-col items-center gap-2 px-4 ${
        variant === 'mobile'
          ? 'bottom-[calc(72px+var(--safe-bottom))]'
          : 'bottom-4'
      }`}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`orion-fade-in pointer-events-auto flex max-w-[min(92vw,460px)] items-center gap-2 rounded-card border px-3 py-2 shadow-2xl backdrop-blur-md ${
            TONE_CLASSES[toast.tone] ?? TONE_CLASSES.info
          }`}
        >
          <p className="min-w-0 flex-1 text-[12px] font-medium leading-snug">{toast.message}</p>
          {toast.actionLabel && (
            <button
              type="button"
              onClick={() => act(toast.id)}
              className="min-h-10 shrink-0 rounded-field border border-accent-hover/60 bg-accent/20 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-accent/40"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            aria-label="Fermer la notification"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-field text-muted transition-colors hover:bg-white/10 hover:text-text"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
