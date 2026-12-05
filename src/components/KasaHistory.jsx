import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { fetchKasaHistory, fetchKasaTotalHistory } from '../services/kasaApi';
import usePolling from '../hooks/usePolling';
import { formatCost, formatEnergy } from '../data/energy';

const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' });
const MONTH_LABEL = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

function shortDate(date) {
  return DAY_LABEL.format(new Date(`${date}T12:00:00`));
}

/** « 2025-12 » → « déc. » (année ajoutée si ce n'est pas l'année en cours). */
function shortMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const label = MONTH_LABEL.format(new Date(year, month - 1, 1)).replace('.', '');
  return year === new Date().getFullYear() ? label : `${label} ${String(year).slice(-2)}`;
}

/**
 * Historique journalier/mensuel lu directement dans le compteur des prises
 * Kasa (HS110). Contrairement à la courbe de la page Énergie, il survit aux
 * périodes où Orion est éteint : c'est la prise qui enregistre.
 *
 * `plugs` sert au sélecteur ; « Toutes les prises » agrège les compteurs.
 */
export default function KasaHistory({
  plugs = [],
  className = '',
  bare = false,
  showHeader = true,
}) {
  const [selection, setSelection] = useState('all');
  const [view, setView] = useState('7d');
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const pickerRef = useRef(null);

  const idsKey = plugs.map((plug) => plug.id).join(',');
  const effectiveSelection =
    selection === 'all' || plugs.some((plug) => plug.id === selection) ? selection : 'all';
  const pickerOptions = [
    { id: 'all', label: 'Toutes les prises' },
    ...plugs.map((plug) => ({ id: plug.id, label: plug.name })),
  ];
  const selectedLabel =
    pickerOptions.find((option) => option.id === effectiveSelection)?.label ?? 'Toutes les prises';

  // Le compteur ajoute un point par jour : on relit toutes les 30 min pour
  // recalculer la prédiction sans recharger la page. `usePolling` suspend la
  // lecture quand l'onglet est caché (aucun appel /api en arrière-plan).
  usePolling(() => setRefreshKey((key) => key + 1), 30 * 60 * 1000);

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, data: null, error: null });
    const loader =
      effectiveSelection === 'all'
        ? fetchKasaTotalHistory()
        : fetchKasaHistory(effectiveSelection);

    loader
      .then((data) => {
        if (!cancelled) setState({ loading: false, data, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, data: null, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveSelection, idsKey, refreshKey]);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onPointerDown = (event) => {
      if (!pickerRef.current?.contains(event.target)) setPickerOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen]);

  const shell = bare ? '' : 'rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5';

  if (state.loading) {
    return (
      <div className={`${shell} flex min-h-0 flex-col ${className}`}>
        {showHeader && (
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Historique du compteur</p>
        )}
        <p className="mt-1 text-[11px] text-slate-400">Lecture des compteurs…</p>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className={`${shell} flex min-h-0 flex-col ${className}`}>
        {showHeader && (
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Historique du compteur</p>
        )}
        <p className="mt-1 text-[11px] text-amber-300/90">Indisponible : {state.error}</p>
      </div>
    );
  }

  const days = state.data?.days ?? [];
  const months = state.data?.months ?? [];
  const currentMonthKey =
    months[months.length - 1]?.month ??
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const monthDays = days.filter((day) => day.date.startsWith(currentMonthKey));
  const monthTotal = monthDays.reduce((sum, day) => sum + day.kwh, 0) || state.data?.monthKwh || 0;

  // Prédiction : consommation réelle du mois + moyenne journalière × jours restants.
  // La moyenne vient du mois en cours ; sur les 1–2 premiers jours, on prend celle
  // du mois précédent pour éviter une projection sur un seul relevé.
  const [currentYear, currentMonth] = currentMonthKey.split('-').map(Number);
  const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  const previousDate = new Date(currentYear, currentMonth - 2, 1);
  const previousMonthKey = `${previousDate.getFullYear()}-${String(
    previousDate.getMonth() + 1
  ).padStart(2, '0')}`;
  const previousDays = days.filter((day) => day.date.startsWith(previousMonthKey));
  const previousTotal = previousDays.reduce((sum, day) => sum + day.kwh, 0);
  const previousAvg = previousDays.length ? previousTotal / previousDays.length : null;

  // La journée en cours est incomplète : on calcule la moyenne sur les jours
  // terminés, puis on projette le reste de la journée + les jours suivants.
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const todayMonthKey = todayKey.slice(0, 7);
  const completedDays = monthDays.filter((day) => day.date < todayKey);
  const completedTotal = completedDays.reduce((sum, day) => sum + day.kwh, 0);
  const currentAvg = completedDays.length ? completedTotal / completedDays.length : null;
  const dailyAvg =
    completedDays.length >= 3 ? currentAvg : previousAvg ?? currentAvg ?? 0;

  const isCurrentMonth =
    now.getFullYear() === currentYear && now.getMonth() + 1 === currentMonth;
  const currentDay = isCurrentMonth ? now.getDate() : daysInMonth;
  const fractionOfDayLeft = isCurrentMonth
    ? Math.max(0, (24 - now.getHours() - now.getMinutes() / 60) / 24)
    : 0;
  const predictedKwh =
    monthTotal +
    dailyAvg * (Math.max(0, daysInMonth - currentDay) + fractionOfDayLeft);

  const avgBasis =
    completedDays.length >= 3
      ? `${completedDays.length} jours terminés`
      : previousAvg != null
        ? 'mois précédent'
        : `${completedDays.length} jour${completedDays.length > 1 ? 's' : ''}`;

  const sevenDays = days.slice(-7);
  const sevenTotal = sevenDays.reduce((sum, day) => sum + day.kwh, 0);
  const max = Math.max(0.05, ...sevenDays.map((day) => day.kwh));
  const lastMonths = months.slice(-12);
  const monthsTotal = lastMonths.reduce((sum, item) => sum + item.kwh, 0);
  const total = view === 'month' ? monthTotal : view === 'year' ? monthsTotal : sevenTotal;
  const totalLabel =
    view === 'month' ? 'Ce mois' : view === 'year' ? '12 derniers mois' : '7 derniers jours';
  const offline = (state.data?.plugs ?? []).filter((plug) => plug.error);

  return (
    <div className={`${shell} flex min-h-0 flex-1 flex-col ${className}`}>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {showHeader && (
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Historique du compteur</p>
        )}
        <div className="ml-auto flex items-center gap-2">
          {plugs.length > 0 && (
            <div ref={pickerRef} className="relative">
              <button
                type="button"
                onClick={() => setPickerOpen((open) => !open)}
                aria-haspopup="listbox"
                aria-expanded={pickerOpen}
                aria-label="Prise à afficher"
                className="flex max-w-[155px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-medium text-slate-300 transition hover:border-white/25 hover:bg-white/[0.08]"
              >
                <span className="truncate">{selectedLabel}</span>
                <ChevronDown
                  size={12}
                  className={`shrink-0 text-slate-500 transition-transform ${
                    pickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {pickerOpen && (
                <div
                  role="listbox"
                  aria-label="Prise à afficher"
                  className="absolute right-0 top-full z-30 mt-1 min-w-[160px] overflow-hidden rounded-xl border border-white/15 bg-[var(--orion-modal)] p-1 shadow-[0_12px_30px_rgba(0,0,0,0.55)]"
                >
                  {pickerOptions.map((option) => {
                    const active = option.id === effectiveSelection;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setSelection(option.id);
                          setPickerOpen(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[10px] transition ${
                          active
                            ? 'bg-amber-300/15 text-amber-200'
                            : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate">{option.label}</span>
                        {active && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          <div
            role="group"
            aria-label="Période de l’historique"
            className="flex overflow-hidden rounded-full border border-white/15 text-[10px] font-semibold"
          >
            {[
              { id: '7d', label: '7 j' },
              { id: 'month', label: 'Ce mois' },
              { id: 'year', label: '12 mois' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={view === option.id}
                onClick={() => setView(option.id)}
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
        </div>
      </div>

      <div className="mt-2 flex shrink-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[9px] uppercase leading-4 tracking-wide text-slate-500">{totalLabel}</p>
          <p className="whitespace-nowrap text-[11px] leading-4 text-slate-300">
            <b className="text-white">{formatEnergy(total)}</b>
            <span className="text-slate-500"> · ≈ {formatCost(total)}</span>
          </p>
        </div>
        <div className="shrink-0 text-right text-[10px] leading-4 text-slate-500">
          {view !== 'month' && monthTotal > 0 && (
            <p className="whitespace-nowrap">
              Ce mois · <b className="text-slate-300">{formatEnergy(monthTotal)}</b>
            </p>
          )}
          {state.data?.todayKwh != null && (
            <p
              className={`whitespace-nowrap ${
                view !== 'month' && monthTotal > 0 ? 'mt-0.5' : ''
              }`}
            >
              Aujourd’hui · {formatEnergy(state.data.todayKwh)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-2 grid shrink-0 grid-cols-2 gap-2">
        <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
          <p className="text-[9px] uppercase tracking-wide text-slate-500">Moyenne / jour</p>
          <p className="font-display text-sm font-bold text-white">{formatEnergy(dailyAvg)}</p>
          <p className="text-[9px] text-amber-300/90">≈ {formatCost(dailyAvg)} / jour</p>
          <p className="text-[9px] text-slate-500">{avgBasis}</p>
        </div>
        <div
          className="rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-2.5 py-1.5"
          title="Projection : consommation réelle + moyenne journalière × (reste de la journée + jours restants)"
        >
          <p className="text-[9px] uppercase tracking-wide text-amber-300/80">Prévision du mois</p>
          <p className="font-display text-sm font-bold text-amber-200">{formatEnergy(predictedKwh)}</p>
          <p className="text-[9px] text-slate-400">≈ {formatCost(predictedKwh)}</p>
        </div>
      </div>

      {view === '7d' ? (
        sevenDays.length ? (
          <>
            <div
              className="mt-2 flex h-14 items-end gap-1"
              role="img"
              aria-label="Consommation des 7 derniers jours"
            >
              {sevenDays.map((day) => (
                <div
                  key={day.date}
                  className="group flex h-full flex-1 flex-col justify-end"
                  title={`${shortDate(day.date)} · ${formatEnergy(day.kwh)}`}
                >
                  <div
                    className="w-full rounded-t bg-amber-300/70 transition group-hover:bg-amber-200"
                    style={{ height: `${Math.max(4, (day.kwh / max) * 100)}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[9px] tabular-nums text-slate-500">
              <span>{shortDate(sevenDays[0].date)}</span>
              <span>{shortDate(sevenDays[sevenDays.length - 1].date)}</span>
            </div>
          </>
        ) : (
          <p className="mt-1 text-[11px] text-slate-500">Aucune donnée journalière enregistrée.</p>
        )
      ) : view === 'year' ? (
        lastMonths.length ? (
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
                  <tr key={item.month} className="border-t border-white/5">
                    <td className="px-2 py-1 capitalize text-slate-300">
                      {shortMonth(item.month)}
                      {item.month === todayMonthKey && (
                        <span className="ml-1 text-[9px] normal-case text-amber-300/70">
                          en cours
                        </span>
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
        ) : (
          <p className="mt-1 text-[11px] text-slate-500">Aucune donnée mensuelle enregistrée.</p>
        )
      ) : monthDays.length ? (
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
                <tr key={day.date} className="border-t border-white/5">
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
      ) : (
        <p className="mt-1 text-[11px] text-slate-500">Aucune donnée mensuelle enregistrée.</p>
      )}

      {offline.length > 0 && (
        <p className="mt-1.5 shrink-0 text-[9px] text-amber-300/80">
          {offline.length} prise{offline.length > 1 ? 's' : ''} hors ligne ignorée
          {offline.length > 1 ? 's' : ''} dans le total.
        </p>
      )}
    </div>
  );
}
