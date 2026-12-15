import { formatCost, formatEnergy } from '../../../data/energy';
import DayBubble from './DayBubble';
import { shortDate, weekdayLabel } from './kasaHistoryFormat';

/**
 * Graphique à barres des 7 derniers jours, avec repère de moyenne, bulle de
 * détail, étiquettes de dates et légende par prise.
 * @param {{ sevenDays: Array<object>, max: number, roomy: boolean, avgPct: number, sevenAvg: number, sevenTotal: number, bh: number | null, mobile: boolean, todayKey: string, selectedDate: string | null, colorFor: (id: string) => string, singleColor: string, getSegments: (date: string) => Array<object>, activeDay: object | null, activeSegments: Array<object>, compactWidth: boolean, bubbleStyle: object | null, bubbleArrowLeft: number, legendPlugs: Array<object>, onToggleDate: (date: string) => void, onHoverDate: (date: string) => void, onLeaveDate: (date: string) => void, onCloseBubble: () => void }} props
 */
export default function SevenDayChart({
  sevenDays,
  max,
  roomy,
  avgPct,
  sevenAvg,
  sevenTotal,
  bh,
  mobile,
  todayKey,
  selectedDate,
  colorFor,
  singleColor,
  getSegments,
  activeDay,
  activeSegments,
  compactWidth,
  bubbleStyle,
  bubbleArrowLeft,
  legendPlugs,
  onToggleDate,
  onHoverDate,
  onLeaveDate,
  onCloseBubble,
}) {
  if (!sevenDays.length) {
    return <p className="mt-1 text-[11px] text-slate-500">Aucune donnée journalière enregistrée.</p>;
  }

  return (
    <div className={`mt-2 flex min-h-0 flex-col ${mobile ? '' : 'flex-1'}`}>
      <div
        className={`relative flex items-end ${roomy ? 'pt-4' : ''} ${
          mobile ? 'h-24' : 'min-h-[46px] flex-1'
        }`}
        role="group"
        aria-label="Consommation des 7 derniers jours · cliquez une barre pour le détail"
      >
        <div className="relative flex h-full w-full items-end gap-1.5 border-b border-white/10">
          {/* Grille de lecture (25 / 50 / 75 %) */}
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {[0.25, 0.5, 0.75].map((ratio) => (
              <span
                key={ratio}
                className="absolute inset-x-0 border-t border-dashed border-white/[0.06]"
                style={{ bottom: `${ratio * 100}%` }}
              />
            ))}
          </div>
          {/* Repère : moyenne de la période affichée */}
          {roomy && sevenAvg > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 z-10"
              style={{ bottom: `${avgPct}%` }}
              aria-hidden="true"
            >
              <div className="border-t border-dashed border-amber-300/35" />
              {bh != null && bh >= 320 && (
                <span className="absolute -top-2 left-0 rounded bg-[var(--orion-card-to)] px-1 text-[8px] font-medium leading-4 text-amber-200/80">
                  moy. {formatEnergy(sevenAvg)}
                </span>
              )}
            </div>
          )}
          {sevenDays.map((day) => {
            const isToday = day.date === todayKey;
            const isSelected = selectedDate === day.date;
            const dimmed = selectedDate != null && !isSelected;
            // Détail de la journée par prise (mode « Toutes les prises »).
            const segments = getSegments(day.date);
            const segmentsTotal = segments.reduce((sum, segment) => sum + segment.kwh, 0);
            const parts = segmentsTotal
              ? segments
              : [{ id: 'total', name: null, color: singleColor, kwh: day.kwh }];
            const partsTotal = segmentsTotal || Math.max(day.kwh, 0.0001);
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onToggleDate(day.date)}
                onMouseEnter={() => onHoverDate(day.date)}
                onMouseLeave={() => onLeaveDate(day.date)}
                onFocus={() => onHoverDate(day.date)}
                onBlur={() => onLeaveDate(day.date)}
                aria-pressed={isSelected}
                aria-label={`${weekdayLabel(day.date)} ${shortDate(day.date)} : ${formatEnergy(
                  day.kwh
                )}, ${formatCost(day.kwh)}. Cliquer pour le détail.`}
                className={`group flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end rounded-md p-0 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 ${
                  dimmed ? 'opacity-50 hover:opacity-80' : ''
                }`}
              >
                {roomy && (
                  <span
                    className={`mb-1 truncate text-[9px] tabular-nums ${
                      isSelected || isToday ? 'font-semibold text-amber-200' : 'text-slate-500'
                    }`}
                  >
                    {formatEnergy(day.kwh)}
                  </span>
                )}
                <div
                  className={`relative w-full max-w-[88px] overflow-hidden rounded-t-md transition group-hover:brightness-110 ${
                    isToday ? 'shadow-[0_0_18px_rgba(252,211,77,0.22)]' : ''
                  } ${isSelected ? 'ring-2 ring-amber-200/80' : ''}`}
                  style={{ height: `${Math.max(4, (day.kwh / max) * 100)}%` }}
                >
                  <div className="flex h-full w-full flex-col-reverse">
                    {parts.map((part) => (
                      <div
                        key={part.id}
                        style={{
                          height: `${(part.kwh / partsTotal) * 100}%`,
                          backgroundColor: part.color,
                        }}
                      />
                    ))}
                  </div>
                  {/* Relief léger : garde le rendu homogène quelle que soit la couleur. */}
                  <span
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/10"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
          {activeDay && (
            <DayBubble
              day={activeDay}
              avg={sevenAvg}
              total={sevenTotal}
              isToday={activeDay.date === todayKey}
              compact={compactWidth}
              selected={Boolean(selectedDate)}
              segments={activeSegments}
              style={bubbleStyle}
              arrowLeft={bubbleArrowLeft}
              onClose={onCloseBubble}
            />
          )}
        </div>
      </div>
      <div className="mt-1.5 flex w-full gap-1.5">
        {sevenDays.map((day) => {
          const isToday = day.date === todayKey;
          const isSelected = selectedDate === day.date;
          const dimmed = selectedDate != null && !isSelected;
          return (
            <span
              key={day.date}
              className={`min-w-0 flex-1 truncate text-center text-[9px] tabular-nums ${
                isSelected
                  ? 'font-semibold text-amber-200'
                  : isToday
                    ? 'text-amber-200/80'
                    : dimmed
                      ? 'text-slate-600'
                      : 'text-slate-500'
              }`}
            >
              {shortDate(day.date)}
            </span>
          );
        })}
      </div>
      {legendPlugs.length > 0 && !compactWidth && (
        <div
          className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] leading-3 text-slate-500"
          aria-label="Couleurs par prise"
        >
          {legendPlugs.map((plug) => (
            <span key={plug.id} className="flex min-w-0 items-center gap-1">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: colorFor(plug.id) }}
                aria-hidden="true"
              />
              <span className="truncate">{plug.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
