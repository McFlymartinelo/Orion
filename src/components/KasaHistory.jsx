import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Plug, X } from 'lucide-react';
import { fetchKasaHistory, fetchKasaTotalHistory } from '../services/kasaApi';
import usePolling from '../hooks/usePolling';
import { formatCost, formatEnergy } from '../data/energy';
import { addFixedToHistory, buildVirtualHistory } from './energy/fixedHistory';

const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' });
const WEEKDAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });
const MONTH_LABEL = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

/** Couleurs de secours si un appareil n'a pas de couleur propre. */
const PLUG_FALLBACK_COLORS = ['#38bdf8', '#a78bfa', '#84cc16', '#fbbf24', '#f472b6', '#34d399'];
/** Couleur de repli quand l'agrégat n'a pas de détail par prise. */
const TOTAL_COLOR = '#d9a441';

/**
 * Adoucit une couleur d'appareil pour le graphique : on conserve sa teinte
 * (donc l'identification de la prise) mais on borne saturation et luminosité,
 * afin d'éviter les tons fluo sur le fond sombre.
 * @param {string} hex Couleur #rrggbb de l'appareil.
 * @param {number} [saturation] Saturation cible (0–1).
 * @param {number} [lightness] Luminosité cible (0–1).
 * @returns {string} Couleur CSS `rgb(...)`.
 */
function softenColor(hex, saturation = 0.5, lightness = 0.62) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!match) return hex;
  const value = parseInt(match[1], 16);
  const r = ((value >> 16) & 0xff) / 255;
  const g = ((value >> 8) & 0xff) / 255;
  const b = (value & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - c / 2;
  let channels;
  if (hue < 60) channels = [c, x, 0];
  else if (hue < 120) channels = [x, c, 0];
  else if (hue < 180) channels = [0, c, x];
  else if (hue < 240) channels = [0, x, c];
  else if (hue < 300) channels = [x, 0, c];
  else channels = [c, 0, x];
  const to255 = (channel) => Math.round((channel + m) * 255);
  return `rgb(${to255(channels[0])}, ${to255(channels[1])}, ${to255(channels[2])})`;
}

/** Tuile de synthèse : moyenne, prévision, cumul du mois, journée en cours. */
function StatTile({ label, value, cost, sub, accent = false, title }) {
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

function shortDate(date) {
  return DAY_LABEL.format(new Date(`${date}T12:00:00`));
}

/** « mercredi » → « Mercredi ». */
function weekdayLabel(date) {
  const label = WEEKDAY_LABEL.format(new Date(`${date}T12:00:00`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Bulle de détail ancrée au-dessus de la barre. Elle apparaît au survol (ou au
 * focus clavier) et reste ouverte après un clic, avec un bouton de fermeture.
 */
function DayBubble({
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
 * `fixedPlugs` ajoute les charges sans compteur (cave à vin) sous forme de
 * série synthétique, sans appel API.
 */
export default function KasaHistory({
  plugs = [],
  fixedPlugs = [],
  className = '',
  bare = false,
  showHeader = true,
  mobile = false,
  w = null,
  bh = null,
}) {
  const [selection, setSelection] = useState('all');
  const [view, setView] = useState('7d');
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState(null);
  const [hoveredDate, setHoveredDate] = useState(null);
  const pickerRef = useRef(null);

  // Les charges fixes (cave à vin) sont présentées comme des prises : elles
  // ont une série synthétique et n'appellent jamais /api/kasa.
  const allPlugs = [...plugs, ...fixedPlugs];
  const idsKey = allPlugs.map((plug) => plug.id).join(',');
  const fixedKey = fixedPlugs.map((plug) => `${plug.id}:${plug.kwhPerDay}`).join(',');
  // Dernière liste de charges fixes : l'effet de chargement dépend de `fixedKey`
  // (valeurs) et non de l'identité du tableau, souvent recréée par le parent.
  const fixedRef = useRef(fixedPlugs);
  fixedRef.current = fixedPlugs;
  const effectiveSelection =
    selection === 'all' || allPlugs.some((plug) => plug.id === selection) ? selection : 'all';
  const pickerOptions = [
    { id: 'all', label: 'Toutes les prises' },
    ...allPlugs.map((plug) => ({ id: plug.id, label: plug.name })),
  ];
  const selectedLabel =
    pickerOptions.find((option) => option.id === effectiveSelection)?.label ?? 'Toutes les prises';

  // Chaque prise garde la couleur qu'elle a sur le plan / dans les widgets ;
  // une couleur de secours est attribuée si l'appareil n'en déclare pas.
  const plugColors = new Map(
    allPlugs.map((plug, index) => [
      plug.id,
      softenColor(plug.color || PLUG_FALLBACK_COLORS[index % PLUG_FALLBACK_COLORS.length]),
    ])
  );
  const colorFor = (id) => plugColors.get(id) ?? TOTAL_COLOR;
  const allColorsGradient = allPlugs.length
    ? `conic-gradient(${allPlugs
        .map((plug, index) => {
          const from = (index / allPlugs.length) * 100;
          const to = ((index + 1) / allPlugs.length) * 100;
          return `${colorFor(plug.id)} ${from}% ${to}%`;
        })
        .join(', ')})`
    : TOTAL_COLOR;

  // Le compteur ajoute un point par jour : on relit toutes les 30 min pour
  // recalculer la prédiction sans recharger la page. `usePolling` suspend la
  // lecture quand l'onglet est caché (aucun appel /api en arrière-plan).
  usePolling(() => setRefreshKey((key) => key + 1), 30 * 60 * 1000);

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, data: null, error: null });

    const selectedFixed = fixedRef.current.find((plug) => plug.id === effectiveSelection);
    let loader;

    if (effectiveSelection === 'all') {
      loader = fetchKasaTotalHistory().then((data) =>
        addFixedToHistory(data, fixedRef.current)
      );
    } else if (selectedFixed) {
      // Charge fixe : pas d'appel API, la série est synthétique.
      loader = Promise.resolve(buildVirtualHistory(selectedFixed));
    } else {
      loader = fetchKasaHistory(effectiveSelection);
    }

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
  }, [effectiveSelection, idsKey, fixedKey, refreshKey]);

  // Une sélection de barre n'a de sens que sur la vue 7 jours de la prise
  // courante : on la referme dès que la période ou la prise change.
  useEffect(() => {
    setSelectedDate(null);
    setHoveredDate(null);
  }, [view, effectiveSelection]);

  useEffect(() => {
    if (!selectedDate) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedDate(null);
        setHoveredDate(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedDate]);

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

  // Détail par prise renvoyé par /api/kasa/history : l'agrégat peut ainsi être
  // dessiné en barres empilées, une couleur par prise. Absent sur l'historique
  // d'une seule prise (les barres prennent alors sa couleur).
  const seriesByPlug = new Map(
    (state.data?.series ?? []).map((entry) => [
      entry.id,
      new Map((entry.days ?? []).map((day) => [day.date, day.kwh])),
    ])
  );
  const stacked = effectiveSelection === 'all' && seriesByPlug.size > 0;
  const legendPlugs = stacked ? allPlugs.filter((plug) => seriesByPlug.has(plug.id)) : [];
  const singleColor = effectiveSelection === 'all' ? TOTAL_COLOR : colorFor(effectiveSelection);
  const pickerDot = effectiveSelection === 'all' ? allColorsGradient : singleColor;

  // Moyenne de la période affichée : sert de repère visuel sur le graphique.
  const sevenAvg = sevenDays.length ? sevenTotal / sevenDays.length : 0;
  const avgPct = Math.min(100, Math.max(0, (sevenAvg / max) * 100));
  // La carte peut être étirée très haut (dernière rangée de la grille) : on
  // n'affiche les valeurs au-dessus des barres que si la hauteur le permet.
  const roomy = mobile || (bh != null && bh >= 240);
  const compactWidth = w != null && w < 380;
  const showMonthStat = view !== 'month' && monthTotal > 0;
  const showTodayStat = state.data?.todayKwh != null;
  // Sur une carte large, les rappels « Ce mois » et « Aujourd’hui » deviennent
  // des tuiles : la rangée de synthèse occupe toute la largeur.
  const wideStats = w != null && w >= 620;
  const statCount = wideStats
    ? 2 + (showMonthStat ? 1 : 0) + (showTodayStat ? 1 : 0)
    : 2;
  // Bulle : le clic fige la sélection, sinon on suit la barre survolée/focus.
  const activeDate = selectedDate ?? hoveredDate;
  const activeIndex = activeDate ? sevenDays.findIndex((day) => day.date === activeDate) : -1;
  const activeDay = activeIndex >= 0 ? sevenDays[activeIndex] : null;
  const activeSegments =
    activeDay && stacked && !compactWidth
      ? allPlugs
          .map((plug) => ({
            id: plug.id,
            name: plug.name,
            color: colorFor(plug.id),
            kwh: seriesByPlug.get(plug.id)?.get(activeDay.date) ?? 0,
          }))
          .filter((segment) => segment.kwh > 0)
      : [];
  const bubbleWidth = compactWidth ? 168 : 196;
  const bubbleHalf = bubbleWidth / 2;
  const chartWidth = w ?? 0;
  const bubbleRawCenter = activeDay ? ((activeIndex + 0.5) / sevenDays.length) * chartWidth : 0;
  const bubbleCenter = chartWidth
    ? Math.min(Math.max(bubbleRawCenter, bubbleHalf + 4), chartWidth - bubbleHalf - 4)
    : 0;
  const bubbleStyle = activeDay
    ? {
        left: chartWidth
          ? `${bubbleCenter}px`
          : `${((activeIndex + 0.5) / sevenDays.length) * 100}%`,
        bottom: `calc(${Math.max(4, (activeDay.kwh / max) * 100)}% + 10px)`,
      }
    : null;
  const bubbleArrowLeft = chartWidth
    ? Math.min(Math.max(bubbleRawCenter - (bubbleCenter - bubbleHalf), 14), bubbleWidth - 14)
    : bubbleHalf;

  return (
    <div className={`${shell} flex min-h-0 flex-1 flex-col ${className}`}>
      {showHeader && (
        <p className="shrink-0 text-[10px] uppercase tracking-wider text-slate-500">
          Historique du compteur
        </p>
      )}

      <div className="flex shrink-0 flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="text-[9px] uppercase leading-3 tracking-[0.14em] text-slate-500">
            {totalLabel}
          </p>
          <p className="mt-0.5 whitespace-nowrap font-display text-lg font-bold leading-6 tabular-nums text-white">
            {formatEnergy(total)}
            <span className="ml-1.5 align-middle text-[10px] font-semibold text-slate-400">
              ≈ {formatCost(total)}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {allPlugs.length > 0 && (
            <div ref={pickerRef} className="relative">
              <button
                type="button"
                onClick={() => setPickerOpen((open) => !open)}
                aria-haspopup="listbox"
                aria-expanded={pickerOpen}
                aria-label="Prise à afficher"
                title={selectedLabel}
                className={
                  compactWidth
                    ? 'flex h-[26px] w-[26px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-slate-300 transition hover:border-white/25 hover:bg-white/[0.08]'
                    : 'flex max-w-[155px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-medium text-slate-300 transition hover:border-white/25 hover:bg-white/[0.08]'
                }
              >
                {compactWidth ? (
                  <Plug
                    size={12}
                    className="shrink-0"
                    style={{ color: effectiveSelection === 'all' ? undefined : singleColor }}
                  />
                ) : (
                  <>
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ background: pickerDot }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{selectedLabel}</span>
                    <ChevronDown
                      size={12}
                      className={`shrink-0 text-slate-500 transition-transform ${
                        pickerOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </>
                )}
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
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{
                            background: option.id === 'all' ? allColorsGradient : colorFor(option.id),
                          }}
                          aria-hidden="true"
                        />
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
              { id: 'month', label: compactWidth ? 'Mois' : 'Ce mois' },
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
              <b className="font-semibold text-slate-200">{formatEnergy(state.data.todayKwh)}</b>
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
            value={formatEnergy(state.data.todayKwh)}
            cost={formatCost(state.data.todayKwh)}
            sub="journée en cours"
          />
        )}
      </div>

      {view === '7d' ? (
        sevenDays.length ? (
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
                  const segments = stacked
                    ? allPlugs
                        .map((plug) => ({
                          id: plug.id,
                          name: plug.name,
                          color: colorFor(plug.id),
                          kwh: seriesByPlug.get(plug.id)?.get(day.date) ?? 0,
                        }))
                        .filter((segment) => segment.kwh > 0)
                    : [];
                  const segmentsTotal = segments.reduce((sum, segment) => sum + segment.kwh, 0);
                  const parts = segmentsTotal
                    ? segments
                    : [{ id: 'total', name: null, color: singleColor, kwh: day.kwh }];
                  const partsTotal = segmentsTotal || Math.max(day.kwh, 0.0001);
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => {
                        setSelectedDate((current) => (current === day.date ? null : day.date));
                        setHoveredDate(null);
                      }}
                      onMouseEnter={() => setHoveredDate(day.date)}
                      onMouseLeave={() =>
                        setHoveredDate((current) => (current === day.date ? null : current))
                      }
                      onFocus={() => setHoveredDate(day.date)}
                      onBlur={() =>
                        setHoveredDate((current) => (current === day.date ? null : current))
                      }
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
                    onClose={() => {
                      setSelectedDate(null);
                      setHoveredDate(null);
                    }}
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
                  <tr
                    key={item.month}
                    className={`border-t border-white/5 ${
                      item.month === todayMonthKey ? 'bg-amber-300/[0.07]' : 'odd:bg-white/[0.02]'
                    }`}
                  >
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
