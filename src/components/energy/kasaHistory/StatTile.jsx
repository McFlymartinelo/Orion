/**
 * Tuile de synthèse : moyenne, prévision, cumul du mois, journée en cours.
 * @param {{ label: string, value: string, cost?: string | null, sub: string, accent?: boolean, title?: string }} props
 */
export default function StatTile({ label, value, cost, sub, accent = false, title }) {
  return (
    <div
      className={`min-w-0 rounded-lg border px-2.5 py-1.5 ${
        accent ? 'border-amber-300/25 bg-amber-300/[0.06]' : 'border-white/10 bg-white/[0.03]'
      }`}
      title={title}
    >
      <p
        className={`truncate text-[9px] uppercase tracking-wide ${
          accent ? 'text-amber-300/80' : 'text-slate-500'
        }`}
      >
        {label}
      </p>
      <p
        className={`font-display text-sm font-bold leading-5 tabular-nums ${
          accent ? 'text-amber-200' : 'text-white'
        }`}
      >
        {value}
        {cost != null && (
          <span
            className={`ml-1 text-[9px] font-medium ${
              accent ? 'text-amber-300/70' : 'text-amber-300/90'
            }`}
          >
            ≈ {cost}
          </span>
        )}
      </p>
      <p className="truncate text-[9px] leading-3 text-slate-500">{sub}</p>
    </div>
  );
}
