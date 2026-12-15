import { formatCost, formatEnergy } from '../../../data/energy';
import StatTile from './StatTile';

/**
 * Rappels « Ce mois » / « Aujourd'hui » et rangée de tuiles de synthèse.
 * @param {{ wideStats: boolean, showMonthStat: boolean, showTodayStat: boolean, mobile: boolean, bh: number | null, monthTotal: number, todayKwh: number | null, dailyAvg: number, predictedKwh: number, avgBasis: string, statCount: number }} props
 */
export default function StatsSection({
  wideStats,
  showMonthStat,
  showTodayStat,
  mobile,
  bh,
  monthTotal,
  todayKwh,
  dailyAvg,
  predictedKwh,
  avgBasis,
  statCount,
}) {
  return (
    <>
      {!wideStats && (showMonthStat || showTodayStat) && (mobile || bh == null || bh >= 230) && (
        <div className="mt-1.5 flex shrink-0 flex-wrap items-center gap-1.5 text-[9px]">
          {showMonthStat && (
            <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-slate-400">
              Ce mois · <b className="font-semibold text-slate-200">{formatEnergy(monthTotal)}</b>
            </span>
          )}
          {showTodayStat && (
            <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-slate-400">
              Aujourd’hui ·{' '}
              <b className="font-semibold text-slate-200">{formatEnergy(todayKwh)}</b>
            </span>
          )}
        </div>
      )}

      <div
        className="mt-2 grid shrink-0 gap-2"
        style={{ gridTemplateColumns: `repeat(${statCount}, minmax(0, 1fr))` }}
      >
        <StatTile
          label="Moyenne / jour"
          value={formatEnergy(dailyAvg)}
          cost={formatCost(dailyAvg)}
          sub={avgBasis}
        />
        <StatTile
          label="Prévision du mois"
          value={formatEnergy(predictedKwh)}
          cost={formatCost(predictedKwh)}
          sub="à la fin du mois"
          accent
          title="Projection : consommation réelle + moyenne journalière × (reste de la journée + jours restants)"
        />
        {wideStats && showMonthStat && (
          <StatTile
            label="Ce mois"
            value={formatEnergy(monthTotal)}
            cost={formatCost(monthTotal)}
            sub="cumul du compteur"
          />
        )}
        {wideStats && showTodayStat && (
          <StatTile
            label="Aujourd’hui"
            value={formatEnergy(todayKwh)}
            cost={formatCost(todayKwh)}
            sub="journée en cours"
          />
        )}
      </div>
    </>
  );
}
