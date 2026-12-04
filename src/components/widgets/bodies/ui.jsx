/** Classes communes des petites cartes internes aux widgets. */
export const CARD = 'rounded-xl border border-white/10 bg-white/[0.02]';

/**
 * Petite tuile de mesure utilisée par plusieurs widgets.
 * @param {{ label: string, value: import('react').ReactNode, unit?: string,
 *   sub?: string, showSub?: boolean, tone?: string }} props
 */
export function Tile({ label, value, unit, sub, showSub, tone = 'text-white' }) {
  return (
    <div className={`${CARD} orion-tile min-w-0 flex-1 overflow-hidden px-2.5 py-1.5`}>
      <p className="truncate text-[9px] uppercase leading-3 tracking-wide text-slate-500">{label}</p>
      <p className={`orion-tile-value truncate font-display text-[15px] font-bold leading-5 tabular-nums ${tone}`}>
        {value}
        {unit && <span className="ml-1 text-[10px] font-semibold text-slate-500">{unit}</span>}
      </p>
      {showSub && sub && <p className="truncate text-[9px] leading-3 text-emerald-300/90">{sub}</p>}
    </div>
  );
}

/**
 * Ligne compacte (listes de lampes, prises, journal…).
 * @param {{ children: import('react').ReactNode, h?: number }} props
 */
export function Row({ children, h = 28 }) {
  return (
    <div
      className="orion-row flex shrink-0 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 text-[11px]"
      style={{ height: h }}
    >
      {children}
    </div>
  );
}

/**
 * Message vide discret.
 * @param {{ children: import('react').ReactNode }} props
 */
export const Empty = ({ children }) => <p className="text-[11px] text-slate-500">{children}</p>;
