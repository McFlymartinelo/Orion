import { formatTempFr, trendArrow, trendLabel } from '../../utils/airQuality';
import AirChart from './AirChart';

const METRICS = [
  { id: 'indoorTemp', label: 'Température' },
  { id: 'co2', label: 'CO₂' },
  { id: 'indoorHumidity', label: 'Humidité' },
];

const PERIODS = [
  { id: '24h', label: '24\u00A0h' },
  { id: '7d', label: '7 jours' },
];

function minMax(points) {
  if (!Array.isArray(points)) return null;
  const values = points
    .map((point) => Number(point.value))
    .filter((value) => Number.isFinite(value));
  if (values.length === 0) return null;
  return { min: Math.min(...values), max: Math.max(...values) };
}

function Range({ range, loading }) {
  if (loading) return <span className="text-[10px] text-muted-2">min/max en cours…</span>;
  if (!range) return <span className="text-[10px] text-muted-2">min/max indisponible</span>;
  return (
    <span className="text-[10px] text-muted-2">
      min {formatTempFr(range.min)} · max {formatTempFr(range.max)}
    </span>
  );
}

/**
 * Carte Températures de la page Air : valeurs intérieures/extérieures,
 * sélecteurs de mesure et de période, puis graphique SVG.
 * @param {{
 *   data: Object,
 *   metric: string,
 *   onMetric: Function,
 *   period: string,
 *   onPeriod: Function,
 *   indoor24: Object,
 *   outdoor24: Object,
 *   series: Array,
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
  indoor24,
  outdoor24,
  series,
  chartStatus,
  chartError,
  isPhone = false,
}) {
  const indoorRange = minMax(indoor24?.points);
  const outdoorRange = minMax(outdoor24?.points);
  const indoorLoading = indoor24?.status === 'loading';
  const outdoorLoading = outdoor24?.status === 'loading';

  return (
    <section
      className={`flex flex-col rounded-card border border-border bg-surface p-3 ${
        isPhone ? 'shrink-0' : 'min-h-0 flex-1'
      }`}
    >
      <div className="flex shrink-0 justify-center">
        <div className="flex w-full max-w-[620px] items-start gap-3 text-center">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-muted-2">Intérieur</p>
            <p
              className={`mt-0.5 flex flex-wrap items-baseline justify-center gap-x-2 font-bold tabular-nums text-on ${
                data.indoorTemp == null ? 'text-[20px]' : 'text-[44px] leading-[46px]'
              }`}
            >
              {data.indoorTemp != null ? formatTempFr(data.indoorTemp) : 'Non mesuré'}
              {data.indoorTemp != null && (
                <span className="text-[14px] font-semibold text-[#f5b453]">
                  <span aria-hidden="true">{trendArrow(data.tempTrend)}</span>{' '}
                  <span className="text-[10px]">{trendLabel(data.tempTrend)}</span>
                </span>
              )}
            </p>
            <Range range={indoorRange} loading={indoorLoading} />
          </div>

          <div className="min-w-0 flex-1 border-l border-border pl-3">
            <p className="text-[11px] font-medium text-muted-2">Extérieur</p>
            <p
              className={`mt-0.5 flex flex-wrap items-baseline justify-center gap-x-2 font-bold tabular-nums text-cold ${
                data.outdoorTemp == null ? 'text-[18px]' : 'text-[32px] leading-[36px]'
              }`}
            >
              {data.outdoorTemp != null ? formatTempFr(data.outdoorTemp) : 'Non mesuré'}
              {data.outdoorTemp != null && (
                <span className="text-[13px] font-semibold" aria-hidden="true">
                  {trendArrow(data.outdoorTempTrend)}
                </span>
              )}
            </p>
            <Range range={outdoorRange} loading={outdoorLoading} />
          </div>
        </div>
      </div>

      <div className="mt-2 flex shrink-0 flex-wrap items-center justify-center gap-2">
        <div
          role="group"
          aria-label="Mesure affichée"
          className="flex h-11 overflow-hidden rounded-field border border-border bg-surface-2"
        >
          {METRICS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onMetric(item.id)}
              aria-pressed={metric === item.id}
              className={`min-w-11 px-2.5 text-[11px] font-semibold transition-colors ${
                metric === item.id
                  ? 'bg-accent text-white'
                  : 'text-muted hover:bg-white/[0.06] hover:text-text'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label="Période affichée"
          className="flex h-11 overflow-hidden rounded-field border border-border bg-surface-2"
        >
          {PERIODS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onPeriod(item.id)}
              aria-pressed={period === item.id}
              className={`min-w-11 px-2.5 text-[11px] font-semibold transition-colors ${
                period === item.id
                  ? 'bg-accent text-white'
                  : 'text-muted hover:bg-white/[0.06] hover:text-text'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className={isPhone ? 'mt-1 h-[220px] shrink-0' : 'mt-1 min-h-0 flex-1'}>
        <AirChart
          series={series}
          metric={metric}
          range={period}
          status={chartStatus}
          error={chartError}
        />
      </div>
    </section>
  );
}
