import { useEffect, useMemo, useRef, useState } from 'react';
import PowerChart from './PowerChart';
import PlugPicker from './kasaHistory/PlugPicker';
import {
  buildAllColorsGradient,
  buildPlugColors,
  colorForPlug,
  TOTAL_COLOR,
} from './kasaHistory/kasaHistoryColors';
import { analyse, fmtTime, PERIODS } from './energyUtils';

/**
 * Widget « Puissance mesurée » : courbe globale ou d'une prise au choix.
 * Les relevés serveur contiennent le détail par prise ; les anciens relevés
 * (total seul) restent disponibles dans la courbe Global.
 */
export default function EnergyPowerBody({ energy, w }) {
  const {
    periodId,
    setPeriodId,
    points: globalPoints,
    from,
    to,
    segments: globalSegments,
    gaps: globalGaps,
    coverage: globalCoverage,
    kasaConnected,
    samples = [],
    allPlugs = [],
  } = energy;

  const [selection, setSelection] = useState('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef(null);

  // Les prises Kasa restent proposées même hors ligne (pour consulter leur
  // historique) ; les prises Matter sans mesure ne polluent pas la liste.
  const plugs = useMemo(
    () => (allPlugs ?? []).filter((d) => d.kasaId || (!d.offline && !d.pending)),
    [allPlugs]
  );
  const plugColors = useMemo(() => buildPlugColors(plugs), [plugs]);
  const colorFor = (id) => colorForPlug(plugColors, id);
  const allColorsGradient = buildAllColorsGradient(plugs, colorFor);
  const effectiveSelection =
    selection === 'all' || plugs.some((plug) => plug.id === selection) ? selection : 'all';
  const isGlobal = effectiveSelection === 'all';
  const selectedPlug = plugs.find((plug) => plug.id === effectiveSelection) ?? null;
  const selectedLabel = isGlobal ? 'Global' : selectedPlug?.name ?? 'Prise';
  const pickerOptions = [
    { id: 'all', label: 'Global' },
    ...plugs.map((plug) => ({ id: plug.id, label: plug.name })),
  ];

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

  const chartPoints = useMemo(() => {
    if (isGlobal) return globalPoints ?? [];
    return (samples ?? [])
      .filter(([t]) => t >= from)
      .flatMap((sample) => {
        const value = sample[2]?.[effectiveSelection];
        return Number.isFinite(value) ? [[sample[0], value]] : [];
      });
  }, [isGlobal, globalPoints, samples, from, effectiveSelection]);

  const selectedMetrics = useMemo(
    () => (isGlobal ? null : analyse(chartPoints)),
    [isGlobal, chartPoints]
  );
  const chartSegments = isGlobal ? globalSegments ?? [] : selectedMetrics?.segments ?? [];
  const chartGaps = isGlobal ? globalGaps ?? [] : selectedMetrics?.gaps ?? [];
  const chartCoverage = isGlobal
    ? globalCoverage ?? 0
    : Math.min(1, (selectedMetrics?.measuredMs ?? 0) / Math.max(1, to - from));
  const chartColor = isGlobal ? TOTAL_COLOR : colorFor(effectiveSelection);
  const hasChart = chartPoints.length > 1;
  const chartStart = chartPoints.length ? Math.max(from, chartPoints[0][0]) : null;
  const selectedUnavailable = !isGlobal && Boolean(selectedPlug?.offline || selectedPlug?.pending);

  const emptyMessage = isGlobal
    ? kasaConnected
      ? 'Collecte en cours : la courbe se construit au fil des relevés (toutes les 30 s).'
      : 'Les prises Kasa sont hors ligne : aucune mesure n’est enregistrée tant qu’elles ne répondent pas.'
    : chartPoints.length === 1
      ? `Premier relevé de ${selectedLabel} enregistré — la courbe se construit toutes les 30 s.`
      : `Aucune mesure pour ${selectedLabel} sur la période. Les courbes par prise se remplissent depuis leur activation.`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-1.5 flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1">
        {plugs.length > 0 && (
          <PlugPicker
            allPlugs={plugs}
            pickerOptions={pickerOptions}
            effectiveSelection={effectiveSelection}
            selectedLabel={selectedLabel}
            pickerOpen={pickerOpen}
            onToggle={() => setPickerOpen((open) => !open)}
            onSelect={(id) => {
              setSelection(id);
              setPickerOpen(false);
            }}
            pickerRef={pickerRef}
            compactWidth={w != null && w < 280}
            singleColor={isGlobal ? TOTAL_COLOR : chartColor}
            allColorsGradient={allColorsGradient}
            colorFor={colorFor}
            menuAlign="left"
          />
        )}
        <span className="text-[10px] text-slate-500">
          {chartStart != null ? `historique depuis ${fmtTime(chartStart)}` : 'aucun relevé sur la période'}
        </span>
        {hasChart && chartCoverage < 0.9 && (
          <span
            className="text-[10px] font-semibold text-amber-300/90"
            title="Zones hachurées = moments où Orion n’a rien relevé (serveur arrêté, rebuild…). Les données ne peuvent pas être reconstruites."
          >
            · {Math.max(1, Math.round(chartCoverage * 100))} % mesuré
          </span>
        )}
        <div
          role="group"
          aria-label="Période"
          className="ml-auto flex overflow-hidden rounded-full border border-white/15 text-[10px] font-semibold"
        >
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === periodId}
              onClick={() => setPeriodId(p.id)}
              className={`px-2.5 py-1 transition ${
                p.id === periodId ? 'bg-sky-400/20 text-sky-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {hasChart ? (
          <PowerChart
            points={chartPoints}
            from={from}
            to={to}
            segments={chartSegments}
            gaps={chartGaps}
            color={chartColor}
            label={selectedLabel}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center px-8 text-center text-xs leading-relaxed text-slate-500">
            {emptyMessage}
          </div>
        )}
        {hasChart && selectedUnavailable && (
          <p className="mt-2 shrink-0 text-[10px] text-amber-300/90">
            {selectedLabel} est hors ligne : la courbe reprendra quand la prise répondra.
          </p>
        )}
        {hasChart && !kasaConnected && !selectedUnavailable && (
          <p className="mt-2 shrink-0 text-[10px] text-amber-300/90">
            Prises Kasa hors ligne : les valeurs affichées sont simulées.
          </p>
        )}
      </div>
    </div>
  );
}
