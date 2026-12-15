/**
 * Sélecteur de période (7 jours, mois en cours, 12 derniers mois).
 * @param {{ view: string, onChange: (view: string) => void, compactWidth: boolean }} props
 */
export default function PeriodToggle({ view, onChange, compactWidth }) {
  return (
    <div
      role="group"
      aria-label="Période de l’historique"
      className="flex overflow-hidden rounded-full border border-white/15 text-[10px] font-semibold"
    >
      {[
        { id: '7d', label: '7 j' },
        { id: 'month', label: compactWidth ? 'Mois' : 'Ce mois' },
        { id: 'year', label: '12 mois' },
      ].map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={view === option.id}
          onClick={() => onChange(option.id)}
          className={`px-2.5 py-1 transition ${
            view === option.id
              ? 'bg-amber-300/20 text-amber-200'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
