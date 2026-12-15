import useLayoutStore, { UI_SCALES } from '../../store/useLayoutStore';

/**
 * Section « Affichage » des réglages : agrandit ou réduit toute l'interface
 * (Normal 100 %, Grand 110 %, Très grand 120 %). Utile sur la tablette murale
 * pour rester lisible à distance ; le réglage est persisté par appareil.
 */
export default function DisplayScaleSettings() {
  const uiScale = useLayoutStore((s) => s.uiScale);
  const setUiScale = useLayoutStore((s) => s.setUiScale);

  return (
    <div className="mt-1 border-t border-border/60 pt-1">
      <p className="px-2.5 pb-1 pt-1.5 text-[12px] font-semibold text-muted-2">Affichage</p>
      <div
        role="group"
        aria-label="Taille de l’interface"
        className="grid grid-cols-3 gap-1.5 px-1.5"
      >
        {UI_SCALES.map((scale) => {
          const active = uiScale === scale.id;
          return (
            <button
              key={scale.id}
              type="button"
              onClick={() => setUiScale(scale.id)}
              aria-pressed={active}
              className={`flex min-h-12 flex-col items-center justify-center rounded-field border px-1 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-accent-hover bg-accent text-white shadow-[0_0_14px_rgba(124,92,255,0.35)]'
                  : 'border-border bg-surface text-muted hover:border-accent-hover/60 hover:text-text'
              }`}
            >
              <span className="leading-4">{scale.label}</span>
              <span className={`text-[9px] leading-3 ${active ? 'text-white/80' : 'text-muted-2'}`}>
                {Math.round(scale.factor * 100)}
                {'\u00A0%'}
              </span>
            </button>
          );
        })}
      </div>
      <p className="px-2.5 pb-1 pt-1.5 text-[10px] leading-snug text-muted-2">
        Agrandit toute l’interface (par défaut 110{'\u00A0'}% en mode tablette).
      </p>
    </div>
  );
}
