import { X } from 'lucide-react';
import { formatCost, formatEnergy } from '../../../data/energy';
import { shortDate, weekdayLabel } from './kasaHistoryFormat';

/**
 * Bulle de détail ancrée au-dessus de la barre. Elle apparaît au survol (ou au
 * focus clavier) et reste ouverte après un clic, avec un bouton de fermeture.
 * @param {{ day: object, avg: number, total: number, isToday: boolean, compact: boolean, selected: boolean, segments?: Array<object>, style: object | null, arrowLeft: number, onClose: () => void }} props
 */
export default function DayBubble({
  day,
  avg,
  total,
  isToday,
  compact,
  selected,
  segments = [],
  style,
  arrowLeft,
  onClose,
}) {
  const deltaPct = avg > 0 ? Math.round(((day.kwh - avg) / avg) * 100) : null;
  const share = total > 0 ? Math.round((day.kwh / total) * 100) : null;

  return (
    <div
      role="status"
      className={`absolute z-30 -translate-x-1/2 rounded-xl border bg-[var(--orion-modal)] text-left shadow-[0_18px_44px_rgba(0,0,0,0.6)] ${
        selected ? 'pointer-events-auto border-white/20' : 'pointer-events-none border-white/10'
      } ${compact ? 'w-[168px] p-2' : 'w-[196px] p-2.5'}`}
      style={style}
    >
      <span
        className="absolute -bottom-[5px] h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-[2px] border-b border-r border-white/15 bg-[var(--orion-modal)]"
        style={{ left: arrowLeft }}
        aria-hidden="true"
      />
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-1 truncate text-[9px] uppercase tracking-[0.08em] text-slate-400">
            <span className="truncate">
              {weekdayLabel(day.date)} {shortDate(day.date)}
            </span>
            {isToday && (
              <span className="shrink-0 rounded bg-amber-300/15 px-1 text-[8px] normal-case tracking-normal text-amber-200">
                en cours
              </span>
            )}
          </p>
          <p className="mt-0.5 font-display text-base font-bold leading-5 tabular-nums text-white">
            {formatEnergy(day.kwh)}
            <span className="ml-1 text-[10px] font-medium text-slate-400">
              ≈ {formatCost(day.kwh)}
            </span>
          </p>
        </div>
        {selected && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le détail du jour"
            className="-mr-1 -mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-white/10 hover:text-white"
          >
            <X size={11} />
          </button>
        )}
      </div>

      {segments.length > 0 && (
        <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
          {segments.map((segment) => (
            <div key={segment.id} className="flex items-center gap-1.5 text-[9px] leading-3">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: segment.color }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate text-slate-300">{segment.name}</span>
              <span className="shrink-0 tabular-nums text-slate-200">
                {formatEnergy(segment.kwh)}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/10 pt-1.5 text-[9px] leading-3">
        {deltaPct != null ? (
          <span
            className={`font-semibold tabular-nums ${
              deltaPct > 0 ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {deltaPct > 0 ? '+' : ''}
            {deltaPct} % <span className="font-normal text-slate-500">vs moy.</span>
          </span>
        ) : (
          <span />
        )}
        {share != null && <span className="tabular-nums text-slate-500">{share} % du total</span>}
      </div>
    </div>
  );
}
