import { Droplets, Thermometer, Wind } from 'lucide-react';
import {
  co2Level,
  formatPctFr,
  formatTempFr,
  humidityLevel,
  trendArrow,
  trendLabel,
} from '../../utils/airQuality';
import AirChart from './AirChart';

const PERIODS = [
  { id: '24h', label: '24\u00A0h' },
  { id: '7d', label: '7\u00A0j' },
];

/**
 * Valeur courante d'une série, formatée selon la mesure.
 * @param {string} metric
 * @param {number|null|undefined} value
 * @returns {string}
 */
function formatSeriesValue(metric, value) {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  if (metric === 'indoorHumidity') return formatPctFr(value);
  if (metric === 'co2') return `${Math.round(value)}\u00A0ppm`;
  return formatTempFr(value);
}

function metricTiles(data) {
  const humidity = humidityLevel(data.indoorHumidity);
  const co2 = co2Level(data.co2);
  return [
    {
      id: 'indoorTemp',
      label: 'Température',
      Icon: Thermometer,
      value: data.indoorTemp != null ? formatTempFr(data.indoorTemp) : '—',
      detail:
        data.indoorTemp != null
          ? `${trendArrow(data.tempTrend)} ${trendLabel(data.tempTrend)}`
          : 'Non mesurée',
      detailColor: '#f5b453',
    },
    {
      id: 'indoorHumidity',
      label: 'Humidité',
      Icon: Droplets,
      value: data.indoorHumidity != null ? formatPctFr(data.indoorHumidity) : '—',
      detail: humidity?.label ?? 'Non mesurée',
      detailColor: humidity?.color,
    },
    {
      id: 'co2',
      label: 'CO₂',
      Icon: Wind,
      value: data.co2 != null ? `${Math.round(data.co2)}\u00A0ppm` : '—',
      detail: co2?.label ?? 'Non mesuré',
      detailColor: co2?.color,
    },
  ];
}

/**
 * Carte « historique » de la page Air : trois tuiles de mesure (qui servent
 * aussi de sélecteur), un petit sélecteur de période, des pastilles par pièce
 * pour afficher ou masquer chaque courbe, puis le graphique.
 * @param {{
 *   data: Object,
 *   metric: string,
 *   onMetric: Function,
 *   period: string,
 *   onPeriod: Function,
 *   series: Array<{id: string, label: string, color: string, points: Array, dashed?: boolean, current?: number|null}>,
 *   hidden: Set<string>,
 *   onToggleSeries: Function,
 *   note?: string|null,
 *   chartStatus: string,
 *   chartError: string|null,
 *   isPhone?: boolean
 * }} props
 */
export default function AirTempCard({
  data,
  metric,
  onMetric,
  period,
  onPeriod,
  series,
  hidden,
  onToggleSeries,
  note = null,
  chartStatus,
  chartError,
  isPhone = false,
}) {
  const tiles = metricTiles(data);
  const visible = series.filter((item) => !hidden.has(item.id));

  return (
    <section
      aria-label="Historique de l’air"
      className={`flex flex-col rounded-card border border-border bg-surface p-3 ${
        isPhone ? 'shrink-0' : 'min-h-0 flex-1'
      }`}
    >
      {/* Au téléphone, la période passe sur sa propre ligne : les tuiles gardent toute la largeur. */}
      <div className={`flex shrink-0 gap-2 ${isPhone ? 'flex-col-reverse' : 'items-start'}`}>
        <div
          role="group"
          aria-label="Mesure affichée"
          className={`grid min-w-0 grid-cols-3 ${isPhone ? 'gap-1.5' : 'flex-1 gap-2'}`}
        >
          {tiles.map(({ id, label, Icon, value, detail, detailColor }) => {
            const active = metric === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onMetric(id)}
                aria-pressed={active}
                className={`flex min-h-11 min-w-0 flex-col items-start rounded-field border py-1.5 text-left transition-colors ${isPhone ? 'px-1.5' : 'px-2.5'} ${
                  active
                    ? 'border-accent bg-accent/15'
                    : 'border-border bg-surface-2 hover:border-accent-hover/40 hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className={`flex items-center text-[11px] font-medium ${isPhone ? 'gap-1' : 'gap-1.5'} ${
                    active ? 'text-text' : 'text-muted-2'
                  }`}
                >
                  <Icon size={13} aria-hidden="true" />
                  {label}
                </span>
                <span className="flex w-full min-w-0 flex-wrap items-baseline gap-x-1.5">
                  <span className="whitespace-nowrap text-[18px] font-bold leading-6 tabular-nums text-text">
                    {value}
                  </span>
                  <span
                    className="truncate text-[10px] font-semibold"
                    style={{ color: detailColor ?? undefined }}
                  >
                    {detail}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Période affichée"
          className={`flex shrink-0 items-center gap-0.5 rounded-field border border-border p-0.5 ${
            isPhone ? 'self-end' : ''
          }`}
        >
          {PERIODS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onPeriod(item.id)}
              aria-pressed={period === item.id}
              className={`h-9 min-w-10 rounded-[8px] px-2 text-[11px] font-semibold transition-colors ${
                period === item.id
                  ? 'bg-white/[0.10] text-text'
                  : 'text-muted-2 hover:text-text'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div
        role="group"
        aria-label="Courbes affichées"
        className="mt-2 flex shrink-0 flex-wrap items-center gap-1.5"
      >
        {series.map((item) => {
          const off = hidden.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggleSeries(item.id)}
              aria-pressed={!off}
              title={off ? `Afficher ${item.label}` : `Masquer ${item.label}`}
              className={`flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] transition-opacity ${
                off ? 'border-border text-muted-2 opacity-50' : 'border-border text-muted'
              }`}
            >
              <span
                aria-hidden="true"
                className="h-[3px] w-3.5 rounded-full"
                style={
                  item.dashed
                    ? {
                        background: `repeating-linear-gradient(90deg, ${item.color} 0 4px, transparent 4px 6px)`,
                      }
                    : { background: item.color }
                }
              />
              {item.label}
              <span className="font-semibold tabular-nums text-text">
                {formatSeriesValue(metric, item.current)}
              </span>
            </button>
          );
        })}
        {note && <span className="text-[10px] text-muted-2">{note}</span>}
      </div>

      <div className={isPhone ? 'mt-1 h-[220px] shrink-0' : 'mt-1 min-h-0 flex-1'}>
        <AirChart
          series={visible}
          metric={metric}
          range={period}
          status={chartStatus}
          error={chartError}
          showLegend={false}
        />
      </div>
    </section>
  );
}
