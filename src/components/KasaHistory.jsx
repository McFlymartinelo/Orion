import { useEffect, useRef, useState } from 'react';
import { fetchKasaHistory, fetchKasaTotalHistory } from '../services/kasaApi';
import usePolling from '../hooks/usePolling';
import { addFixedToHistory, buildVirtualHistory } from './energy/fixedHistory';
import { buildAllColorsGradient, buildPlugColors, colorForPlug } from './energy/kasaHistory/kasaHistoryColors';
import { computeBubbleLayout, computeHistoryMetrics, getDaySegments } from './energy/kasaHistory/kasaHistoryMath';
import HistoryHeader from './energy/kasaHistory/HistoryHeader';
import StatsSection from './energy/kasaHistory/StatsSection';
import SevenDayChart from './energy/kasaHistory/SevenDayChart';
import { DaysTable, MonthsTable } from './energy/kasaHistory/HistoryTables';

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
  const plugColors = buildPlugColors(allPlugs);
  const colorFor = (id) => colorForPlug(plugColors, id);
  const allColorsGradient = buildAllColorsGradient(allPlugs, colorFor);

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

  const {
    monthDays,
    monthTotal,
    todayKey,
    todayMonthKey,
    dailyAvg,
    predictedKwh,
    avgBasis,
    sevenDays,
    sevenTotal,
    max,
    lastMonths,
    monthsTotal,
    total,
    totalLabel,
    offline,
    seriesByPlug,
    stacked,
    legendPlugs,
    singleColor,
    showMonthStat,
    showTodayStat,
    sevenAvg,
    avgPct,
  } = computeHistoryMetrics({
    data: state.data,
    view,
    allPlugs,
    colorFor,
    effectiveSelection,
  });

  // La carte peut être étirée très haut (dernière rangée de la grille) : on
  // n'affiche les valeurs au-dessus des barres que si la hauteur le permet.
  const roomy = mobile || (bh != null && bh >= 240);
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
  const { compactWidth, bubbleStyle, bubbleArrowLeft } = computeBubbleLayout({
    activeDay,
    activeIndex,
    sevenDays,
    max,
    w,
  });
  const getSegments = (date) =>
    getDaySegments({ date, stacked, allPlugs, colorFor, seriesByPlug });
  const activeSegments =
    activeDay && stacked && !compactWidth ? getSegments(activeDay.date) : [];

  const handleTogglePicker = () => setPickerOpen((open) => !open);
  const handleSelectPlug = (id) => {
    setSelection(id);
    setPickerOpen(false);
  };
  const handleToggleDate = (date) => {
    setSelectedDate((current) => (current === date ? null : date));
    setHoveredDate(null);
  };
  const handleHoverDate = (date) => setHoveredDate(date);
  const handleLeaveDate = (date) =>
    setHoveredDate((current) => (current === date ? null : current));
  const handleCloseBubble = () => {
    setSelectedDate(null);
    setHoveredDate(null);
  };

  return (
    <div className={`${shell} flex min-h-0 flex-1 flex-col ${className}`}>
      {showHeader && (
        <p className="shrink-0 text-[10px] uppercase tracking-wider text-slate-500">
          Historique du compteur
        </p>
      )}

      <HistoryHeader
        totalLabel={totalLabel}
        total={total}
        allPlugs={allPlugs}
        pickerOptions={pickerOptions}
        effectiveSelection={effectiveSelection}
        selectedLabel={selectedLabel}
        pickerOpen={pickerOpen}
        onTogglePicker={handleTogglePicker}
        onSelectPlug={handleSelectPlug}
        pickerRef={pickerRef}
        compactWidth={compactWidth}
        singleColor={singleColor}
        allColorsGradient={allColorsGradient}
        colorFor={colorFor}
        view={view}
        onChangeView={setView}
      />

      <StatsSection
        wideStats={wideStats}
        showMonthStat={showMonthStat}
        showTodayStat={showTodayStat}
        mobile={mobile}
        bh={bh}
        monthTotal={monthTotal}
        todayKwh={state.data?.todayKwh}
        dailyAvg={dailyAvg}
        predictedKwh={predictedKwh}
        avgBasis={avgBasis}
        statCount={statCount}
      />

      {view === '7d' ? (
        <SevenDayChart
          sevenDays={sevenDays}
          max={max}
          roomy={roomy}
          avgPct={avgPct}
          sevenAvg={sevenAvg}
          sevenTotal={sevenTotal}
          bh={bh}
          mobile={mobile}
          todayKey={todayKey}
          selectedDate={selectedDate}
          colorFor={colorFor}
          singleColor={singleColor}
          getSegments={getSegments}
          activeDay={activeDay}
          activeSegments={activeSegments}
          compactWidth={compactWidth}
          bubbleStyle={bubbleStyle}
          bubbleArrowLeft={bubbleArrowLeft}
          legendPlugs={legendPlugs}
          onToggleDate={handleToggleDate}
          onHoverDate={handleHoverDate}
          onLeaveDate={handleLeaveDate}
          onCloseBubble={handleCloseBubble}
        />
      ) : view === 'year' ? (
        <MonthsTable
          lastMonths={lastMonths}
          monthsTotal={monthsTotal}
          todayMonthKey={todayMonthKey}
        />
      ) : (
        <DaysTable monthDays={monthDays} monthTotal={monthTotal} todayKey={todayKey} />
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
