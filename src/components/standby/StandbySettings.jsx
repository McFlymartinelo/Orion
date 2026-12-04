import useLayoutStore from '../../store/useLayoutStore';

/** Choix de délai proposés dans les réglages (0 = jamais). */
const DELAYS = [
  { value: 0, label: 'Jamais' },
  { value: 1, label: '1\u00A0min' },
  { value: 3, label: '3\u00A0min' },
  { value: 5, label: '5\u00A0min' },
  { value: 10, label: '10\u00A0min' },
  { value: 30, label: '30\u00A0min' },
];

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function HourSelect({ label, value, onChange }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="min-h-11 rounded-field border border-border bg-surface px-1.5 text-[11px] tabular-nums text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
    >
      {HOURS.map((hour) => (
        <option key={hour} value={hour}>
          {hour}
          {'\u00A0'}h
        </option>
      ))}
    </select>
  );
}

/**
 * Section « Veille » des panneaux de réglages (Maquette et accueil simplifié).
 * Les valeurs sont persistées avec la disposition.
 */
export default function StandbySettings() {
  const standbyMinutes = useLayoutStore((s) => s.standbyMinutes);
  const setStandbyMinutes = useLayoutStore((s) => s.setStandbyMinutes);
  const keepAwake = useLayoutStore((s) => s.standbyKeepAwake);
  const setKeepAwake = useLayoutStore((s) => s.setStandbyKeepAwake);
  const nightStart = useLayoutStore((s) => s.standbyNightStart);
  const setNightStart = useLayoutStore((s) => s.setStandbyNightStart);
  const nightEnd = useLayoutStore((s) => s.standbyNightEnd);
  const setNightEnd = useLayoutStore((s) => s.setStandbyNightEnd);

  return (
    <div className="mt-1 border-t border-border/60 pt-1">
      <p className="px-2.5 pb-1 pt-1.5 text-[12px] font-semibold text-muted-2">Veille</p>

      <div
        role="group"
        aria-label="Délai d’inactivité avant la veille"
        className="grid grid-cols-3 gap-1 px-1"
      >
        {DELAYS.map((delay) => {
          const active = standbyMinutes === delay.value;
          return (
            <button
              key={delay.value}
              type="button"
              aria-pressed={active}
              onClick={() => setStandbyMinutes(delay.value)}
              className={`min-h-11 rounded-field border px-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-accent bg-accent/20 text-text'
                  : 'border-border bg-surface text-muted hover:border-accent-hover/60 hover:text-text'
              }`}
            >
              {delay.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={keepAwake}
        onClick={() => setKeepAwake(!keepAwake)}
        className="mt-1 flex min-h-11 w-full items-center justify-between gap-2 rounded-field px-2.5 py-1.5 text-left transition-colors hover:bg-white/[0.06]"
      >
        <span className="text-[11px] text-text">Garder l’écran allumé</span>
        <span
          aria-hidden="true"
          className={`relative h-[18px] w-8 shrink-0 rounded-full transition-colors ${
            keepAwake ? 'bg-accent' : 'bg-white/15'
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-transform ${
              keepAwake ? 'translate-x-3.5' : ''
            }`}
          />
        </span>
      </button>

      <div className="flex min-h-11 items-center justify-between gap-2 px-2.5 py-1">
        <span className="text-[11px] leading-tight text-muted">
          Nuit
          <span className="block text-[10px] text-muted-2">assombrit l’écran</span>
        </span>
        <div className="flex items-center gap-1">
          <HourSelect label="Début de la nuit" value={nightStart} onChange={setNightStart} />
          <span aria-hidden="true" className="text-[11px] text-muted-2">
            →
          </span>
          <HourSelect label="Fin de la nuit" value={nightEnd} onChange={setNightEnd} />
        </div>
      </div>
    </div>
  );
}
