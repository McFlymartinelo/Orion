import { useMemo } from 'react';
import { ChevronRight, CloudSun, Droplets, RefreshCw, Thermometer, Wind } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import useAirData from '../../hooks/useAirData';
import { useIsPhone } from '../../hooks/useMediaQuery';
import useAirHistory from '../air/useAirHistory';
import {
  co2Level,
  co2Ratio,
  formatPctFr,
  formatTempFr,
  humidityLevel,
  trendArrow,
} from '../../utils/airQuality';

function oneHourDelta(points) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const valid = points
    .map((point) => ({ at: Date.parse(point.at), value: Number(point.value) }))
    .filter((point) => Number.isFinite(point.at) && Number.isFinite(point.value))
    .sort((a, b) => a.at - b.at);
  if (valid.length < 2) return null;
  const latest = valid[valid.length - 1];
  const target = latest.at - 3_600_000;
  let earlier = null;
  let bestGap = Infinity;
  for (let index = valid.length - 2; index >= 0; index -= 1) {
    const gap = Math.abs(valid[index].at - target);
    if (gap < bestGap) {
      bestGap = gap;
      earlier = valid[index];
    }
  }
  if (!earlier || bestGap > 50 * 60_000) return null;
  return latest.value - earlier.value;
}

function Ceil({ icon: Icon, label, children, className = '' }) {
  return (
    <div className={`flex min-w-0 items-center gap-2 px-3 ${className}`}>
      <Icon size={15} strokeWidth={1.9} aria-hidden="true" className="shrink-0 text-muted-2" />
      <div className="min-w-0">
        <p className="orion-airstrip-label truncate text-[10px] font-medium leading-3 text-muted-2">
          {label}
        </p>
        {children}
      </div>
    </div>
  );
}

function AirSkeleton() {
  return (
    <div className="flex h-full flex-1 items-stretch" aria-hidden="true">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="flex flex-1 flex-col justify-center gap-1.5 px-3">
          <div className="orion-skeleton h-2 w-12 rounded-full" />
          <div className="orion-skeleton h-4 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * Bandeau Air de l'accueil. Sur tablette/PC il devient une ligne compacte à
 * droite du titre sous 760 px de haut ; sur téléphone, une rangée de pastilles
 * défilantes sous les indicateurs. Toute la surface ouvre la page Air.
 * @param {{variant?: 'auto'|'phone'}} props
 */
export default function AirStrip({ variant = 'auto' }) {
  const setPage = useLayoutStore((state) => state.setPage);
  const syncNetatmo = useOrionStore((state) => state.syncNetatmo);
  const isPhone = useIsPhone();
  const phone = variant === 'phone' || isPhone;
  const { data, simulated, disconnected, syncing } = useAirData();

  const historyEnabled = Boolean(data) && !simulated;
  const indoorHistory = useAirHistory('indoorTemp', '24h', {
    simulated,
    enabled: historyEnabled,
  });

  const delta1h = useMemo(() => oneHourDelta(indoorHistory.points), [indoorHistory.points]);

  if (disconnected) {
    return (
      <button
        type="button"
        onClick={() => syncNetatmo?.()}
        aria-label="Station Netatmo injoignable, réessayer la synchronisation"
        className={`orion-airstrip charge flex items-center justify-center gap-2 rounded-card border border-[#f5b45366] bg-[#f5b45314] px-4 text-[12px] font-medium text-[#f5d19b] transition-colors hover:bg-[#f5b45324] ${
          phone ? 'mx-4 min-h-14 w-[calc(100%-2rem)]' : 'mx-4 mb-2 h-16'
        }`}
      >
        <RefreshCw size={15} aria-hidden="true" className="shrink-0" />
        <span>
          Station Netatmo injoignable
          <span className="mx-1 text-[#f5b45399]">·</span>
          <span className="underline decoration-[#f5d19b66] underline-offset-2">Réessayer</span>
        </span>
      </button>
    );
  }

  const openAir = () => setPage('air');
  const showSkeleton = syncing && !data;
  const indoorTemp = data?.indoorTemp;
  const outdoorTemp = data?.outdoorTemp;
  const humidity = data?.indoorHumidity;
  const co2 = data?.co2;
  const humidityInfo = humidityLevel(humidity);
  const co2Info = co2Level(co2);
  const co2Percent = Math.min(99, Math.max(1, co2Ratio(co2) * 100));

  const tempArrow = trendArrow(
    data?.tempTrend ?? (delta1h > 0.05 ? 'up' : delta1h < -0.05 ? 'down' : 'stable')
  );
  const outdoorArrow = trendArrow(data?.outdoorTempTrend);
  const deltaLabel =
    delta1h != null && Math.abs(delta1h) >= 0.05
      ? `${delta1h > 0 ? '+' : ''}${formatTempFr(delta1h)}`
      : null;

  const cells = (
    <>
      <Ceil icon={Thermometer} label="Intérieur" className="orion-airstrip-cell">
        <p className="orion-airstrip-value flex min-w-0 items-baseline gap-1 text-[20px] font-bold leading-6 tabular-nums text-text">
          <span className="truncate">
            {indoorTemp != null ? formatTempFr(indoorTemp) : 'Non mesuré'}
          </span>
          {indoorTemp != null && (
            <span className="shrink-0 text-[13px] font-semibold text-[#f5b453]">
              {tempArrow}
              {deltaLabel && (
                <span className="orion-airstrip-delta ml-0.5 text-[10px]">{deltaLabel}</span>
              )}
            </span>
          )}
        </p>
      </Ceil>

      <Ceil icon={Droplets} label="Humidité" className="orion-airstrip-cell border-l border-border">
        <p className="orion-airstrip-value flex min-w-0 items-baseline gap-1.5 text-[20px] font-bold leading-6 tabular-nums text-text">
          <span className="truncate">{humidity != null ? formatPctFr(humidity) : 'Non mesuré'}</span>
          {humidityInfo && (
            <span
              className="orion-airstrip-sub shrink-0 text-[10px] font-semibold"
              style={{ color: humidityInfo.color }}
            >
              {humidityInfo.label}
            </span>
          )}
        </p>
      </Ceil>

      <Ceil icon={Wind} label="CO₂" className="orion-airstrip-cell border-l border-border">
        <p className="orion-airstrip-value flex min-w-0 items-baseline gap-1 text-[20px] font-bold leading-6 tabular-nums text-text">
          <span className="truncate">
            {co2 != null ? Math.round(co2) : 'Non mesuré'}
            {co2 != null && <span className="ml-1 text-[10px] font-semibold text-muted-2">ppm</span>}
          </span>
          {co2Info && (
            <span
              className="orion-airstrip-sub shrink-0 text-[10px] font-semibold"
              style={{ color: co2Info.color }}
            >
              {co2Info.label}
            </span>
          )}
        </p>
        {co2 != null && (
          <div className="orion-airstrip-bar relative mt-1">
            <div className="flex h-1.5 w-full overflow-hidden rounded-full" aria-hidden="true">
              <span className="bg-[#4ade80]" style={{ width: '40%' }} />
              <span className="bg-[#facc15]" style={{ width: '10%' }} />
              <span className="bg-[#fb923c]" style={{ width: '20%' }} />
              <span className="bg-[#f43f5e]" style={{ width: '30%' }} />
            </div>
            <span
              aria-hidden="true"
              className="absolute top-1/2 h-2.5 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
              style={{ left: `calc(${co2Percent}% - 2px)` }}
            />
          </div>
        )}
      </Ceil>

      <Ceil icon={CloudSun} label="Extérieur" className="orion-airstrip-cell border-l border-border">
        <p className="orion-airstrip-value flex min-w-0 items-baseline gap-1 text-[20px] font-bold leading-6 tabular-nums text-cold">
          <span className="truncate">
            {outdoorTemp != null ? formatTempFr(outdoorTemp) : 'Non mesuré'}
          </span>
          {outdoorTemp != null && (
            <span className="shrink-0 text-[13px] font-semibold">{outdoorArrow}</span>
          )}
          {data?.outdoorHumidity != null && (
            <span className="orion-airstrip-sub ml-0.5 shrink-0 text-[10px] font-medium text-muted-2">
              {formatPctFr(data.outdoorHumidity)}
            </span>
          )}
        </p>
      </Ceil>
    </>
  );

  if (phone) {
    return (
      <div className="orion-hscroll flex shrink-0 gap-2 overflow-x-auto px-4 pb-1">
        <button
          type="button"
          onClick={openAir}
          aria-label="Air et confort : voir le détail"
          className="orion-airstrip-phone flex min-h-14 min-w-max shrink-0 items-stretch rounded-full border border-border bg-surface text-left transition-colors hover:border-accent-hover/60 hover:bg-surface-2"
        >
          {showSkeleton ? <AirSkeleton /> : cells}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={openAir}
      aria-label="Air et confort : voir le détail"
      className="orion-airstrip mx-4 mb-2 flex h-16 shrink-0 items-stretch overflow-hidden rounded-card border border-border bg-surface text-left transition-colors hover:border-accent-hover/60 hover:bg-surface-2"
    >
      {showSkeleton ? (
        <AirSkeleton />
      ) : (
        <div className="orion-airstrip-grid grid min-w-0 flex-1 grid-cols-[1fr_1fr_1.45fr_1fr]">
          {cells}
        </div>
      )}
      <span className="orion-airstrip-chevron flex w-9 shrink-0 items-center justify-center border-l border-border text-muted-2">
        <ChevronRight size={16} aria-hidden="true" />
      </span>
    </button>
  );
}
