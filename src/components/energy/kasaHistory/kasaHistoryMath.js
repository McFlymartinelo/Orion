import { TOTAL_COLOR } from './kasaHistoryColors';

/**
 * Détail par prise d'une journée pour les barres empilées et la bulle.
 * @param {{ date: string, stacked: boolean, allPlugs: Array<object>, colorFor: (id: string) => string, seriesByPlug: Map<string, Map<string, number>> }} params
 * @returns {Array<{ id: string, name: string, color: string, kwh: number }>} Segments positifs de la journée.
 */
export function getDaySegments({ date, stacked, allPlugs, colorFor, seriesByPlug }) {
  if (!stacked) return [];
  return allPlugs
    .map((plug) => ({
      id: plug.id,
      name: plug.name,
      color: colorFor(plug.id),
      kwh: seriesByPlug.get(plug.id)?.get(date) ?? 0,
    }))
    .filter((segment) => segment.kwh > 0);
}

/**
 * Calcule les données dérivées de l'historique affiché : cumuls, prévision,
 * moyenne de la période et séries empilées.
 * @param {{ data: object | null, view: string, allPlugs: Array<object>, colorFor: (id: string) => string, effectiveSelection: string, now?: Date }} params
 * @returns {object} Métriques prêtes pour le rendu.
 */
export function computeHistoryMetrics({
  data,
  view,
  allPlugs,
  colorFor,
  effectiveSelection,
  now = new Date(),
}) {
  const days = data?.days ?? [];
  const months = data?.months ?? [];
  const currentMonthKey =
    months[months.length - 1]?.month ??
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthDays = days.filter((day) => day.date.startsWith(currentMonthKey));
  const monthTotal = monthDays.reduce((sum, day) => sum + day.kwh, 0) || data?.monthKwh || 0;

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
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const todayMonthKey = todayKey.slice(0, 7);
  const completedDays = monthDays.filter((day) => day.date < todayKey);
  const completedTotal = completedDays.reduce((sum, day) => sum + day.kwh, 0);
  const currentAvg = completedDays.length ? completedTotal / completedDays.length : null;
  const dailyAvg = completedDays.length >= 3 ? currentAvg : previousAvg ?? currentAvg ?? 0;

  const isCurrentMonth = now.getFullYear() === currentYear && now.getMonth() + 1 === currentMonth;
  const currentDay = isCurrentMonth ? now.getDate() : daysInMonth;
  const fractionOfDayLeft = isCurrentMonth
    ? Math.max(0, (24 - now.getHours() - now.getMinutes() / 60) / 24)
    : 0;
  const predictedKwh =
    monthTotal + dailyAvg * (Math.max(0, daysInMonth - currentDay) + fractionOfDayLeft);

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
  const offline = (data?.plugs ?? []).filter((plug) => plug.error);

  // Détail par prise renvoyé par /api/kasa/history : l'agrégat peut ainsi être
  // dessiné en barres empilées, une couleur par prise. Absent sur l'historique
  // d'une seule prise (les barres prennent alors sa couleur).
  const seriesByPlug = new Map(
    (data?.series ?? []).map((entry) => [
      entry.id,
      new Map((entry.days ?? []).map((day) => [day.date, day.kwh])),
    ])
  );
  const stacked = effectiveSelection === 'all' && seriesByPlug.size > 0;
  const legendPlugs = stacked ? allPlugs.filter((plug) => seriesByPlug.has(plug.id)) : [];
  const singleColor = effectiveSelection === 'all' ? TOTAL_COLOR : colorFor(effectiveSelection);

  // Moyenne de la période affichée : sert de repère visuel sur le graphique.
  const sevenAvg = sevenDays.length ? sevenTotal / sevenDays.length : 0;
  const avgPct = Math.min(100, Math.max(0, (sevenAvg / max) * 100));
  const showMonthStat = view !== 'month' && monthTotal > 0;
  const showTodayStat = data?.todayKwh != null;

  return {
    days,
    months,
    currentMonthKey,
    monthDays,
    monthTotal,
    daysInMonth,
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
  };
}

/**
 * Positionne la bulle de détail au-dessus de sa barre en la bornant aux bords du graphique.
 * @param {{ activeDay: object | null, activeIndex: number, sevenDays: Array<object>, max: number, w: number | null }} params
 * @returns {{ compactWidth: boolean, bubbleStyle: object | null, bubbleArrowLeft: number }} Position et flèche de la bulle.
 */
export function computeBubbleLayout({ activeDay, activeIndex, sevenDays, max, w }) {
  const compactWidth = w != null && w < 380;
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

  return { compactWidth, bubbleStyle, bubbleArrowLeft };
}
