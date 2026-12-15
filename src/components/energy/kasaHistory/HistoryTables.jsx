import { formatCost, formatEnergy } from '../../../data/energy';
import { shortDate, shortMonth } from './kasaHistoryFormat';

/**
 * Tableau des 12 derniers mois (vue « 12 mois »).
 * @param {{ lastMonths: Array<{ month: string, kwh: number }>, monthsTotal: number, todayMonthKey: string }} props
 */
export function MonthsTable({ lastMonths, monthsTotal, todayMonthKey }) {
  if (!lastMonths.length) {
    return <p className="mt-1 text-[11px] text-slate-500">Aucune donnée mensuelle enregistrée.</p>;
  }

  return (
    <div className="mt-2 max-h-[28rem] min-h-0 flex-1 overflow-y-auto rounded-lg border border-white/5 lg:max-h-none">
      <table className="w-full text-[10px]">
        <thead className="sticky top-0 bg-[var(--orion-card-to)] text-slate-500">
          <tr>
            <th className="px-2 py-1 text-left font-medium">Mois</th>
            <th className="px-2 py-1 text-right font-medium">kWh</th>
            <th className="px-2 py-1 text-right font-medium">Prix</th>
          </tr>
        </thead>
        <tbody>
          {lastMonths.map((item) => (
            <tr
              key={item.month}
              className={`border-t border-white/5 ${
                item.month === todayMonthKey ? 'bg-amber-300/[0.07]' : 'odd:bg-white/[0.02]'
              }`}
            >
              <td className="px-2 py-1 capitalize text-slate-300">
                {shortMonth(item.month)}
                {item.month === todayMonthKey && (
                  <span className="ml-1 text-[9px] normal-case text-amber-300/70">en cours</span>
                )}
              </td>
              <td className="px-2 py-1 text-right tabular-nums text-white">
                {formatEnergy(item.kwh)}
              </td>
              <td className="px-2 py-1 text-right tabular-nums text-amber-300">
                {formatCost(item.kwh)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="sticky bottom-0 bg-[var(--orion-card-to)]">
          <tr className="border-t border-white/10">
            <td className="px-2 py-1 text-left font-semibold text-slate-300">Total</td>
            <td className="px-2 py-1 text-right font-semibold tabular-nums text-white">
              {formatEnergy(monthsTotal)}
            </td>
            <td className="px-2 py-1 text-right font-semibold tabular-nums text-amber-300">
              {formatCost(monthsTotal)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/**
 * Tableau des jours du mois en cours (vue « Ce mois »).
 * @param {{ monthDays: Array<{ date: string, kwh: number }>, monthTotal: number, todayKey: string }} props
 */
export function DaysTable({ monthDays, monthTotal, todayKey }) {
  if (!monthDays.length) {
    return <p className="mt-1 text-[11px] text-slate-500">Aucune donnée mensuelle enregistrée.</p>;
  }

  return (
    <div className="mt-2 max-h-[28rem] min-h-0 flex-1 overflow-y-auto rounded-lg border border-white/5 lg:max-h-none">
      <table className="w-full text-[10px]">
        <thead className="sticky top-0 bg-[var(--orion-card-to)] text-slate-500">
          <tr>
            <th className="px-2 py-1 text-left font-medium">Jour</th>
            <th className="px-2 py-1 text-right font-medium">kWh</th>
            <th className="px-2 py-1 text-right font-medium">Prix</th>
          </tr>
        </thead>
        <tbody>
          {monthDays.map((day) => (
            <tr
              key={day.date}
              className={`border-t border-white/5 ${
                day.date === todayKey ? 'bg-amber-300/[0.07]' : 'odd:bg-white/[0.02]'
              }`}
            >
              <td className="px-2 py-1 text-slate-300">{shortDate(day.date)}</td>
              <td className="px-2 py-1 text-right tabular-nums text-white">
                {formatEnergy(day.kwh)}
              </td>
              <td className="px-2 py-1 text-right tabular-nums text-amber-300">
                {formatCost(day.kwh)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="sticky bottom-0 bg-[var(--orion-card-to)]">
          <tr className="border-t border-white/10">
            <td className="px-2 py-1 text-left font-semibold text-slate-300">Total</td>
            <td className="px-2 py-1 text-right font-semibold tabular-nums text-white">
              {formatEnergy(monthTotal)}
            </td>
            <td className="px-2 py-1 text-right font-semibold tabular-nums text-amber-300">
              {formatCost(monthTotal)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
