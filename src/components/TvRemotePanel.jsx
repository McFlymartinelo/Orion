import { useEffect } from 'react';
import { Tv, X } from 'lucide-react';
import TvControlWidget from './TvControlWidget';

/**
 * Enveloppe de la télécommande ouverte depuis la carte TV : feuille latérale
 * à droite sur tablette/PC, feuille qui monte du bas sur téléphone.
 */
export default function TvRemotePanel({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 sm:items-stretch sm:justify-end"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Télécommande de la TV"
        className="orion-tv-panel flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-panel border border-border bg-[var(--orion-overlay)] shadow-[0_-18px_60px_rgba(0,0,0,0.55)] sm:h-full sm:max-h-none sm:w-[min(380px,94vw)] sm:rounded-none sm:border-y-0 sm:border-r-0 xl:w-[min(420px,94vw)] min-[1600px]:w-[min(560px,94vw)]"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-field bg-accent/15 text-accent-hover">
              <Tv size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-semibold text-text">Télécommande</h2>
              <p className="truncate text-[11px] text-muted">TV Philips · séjour</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la télécommande"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-muted transition-colors hover:text-text active:scale-95"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="orion-scroll min-h-0 flex-1 overflow-y-auto p-3">
          <TvControlWidget deviceId="tv" />
        </div>
      </div>
    </div>
  );
}
