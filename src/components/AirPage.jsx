import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Wind } from 'lucide-react';
import useOrionStore from '../store/useOrionStore';
import useWeatherStore from '../store/useWeatherStore';
import useAirData from '../hooks/useAirData';
import { useIsPhone } from '../hooks/useMediaQuery';
import { airAdvice } from '../utils/airAdvice';
import { co2Level } from '../utils/airQuality';
import AirTempCard from './air/AirTempCard';
import AirSensorsCard from './air/AirSensorsCard';
import Co2Gauge from './air/Co2Gauge';
import ComfortGrid from './air/ComfortGrid';
import AirAdvice from './air/AirAdvice';
import AirAlertsCard from './air/AirAlertsCard';
import useAirHistory from './air/useAirHistory';

function relativeReleve(iso) {
  if (!iso) return 'relevé à l’instant';
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return 'relevé à l’instant';
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60_000));
  if (minutes < 1) return 'relevé à l’instant';
  if (minutes < 60) return `relevé il y a ${minutes}\u00A0min`;
  const hours = Math.floor(minutes / 60);
  return `relevé il y a ${hours}\u00A0h`;
}

function combinedStatus(histories) {
  if (histories.some((history) => history.status === 'ready')) return { status: 'ready', error: null };
  const error = histories.find((history) => history.status === 'error');
  if (error) return { status: 'error', error: error.error };
  return { status: 'loading', error: null };
}

function PageSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 gap-3 px-4 pb-3">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="orion-skeleton flex-1 rounded-card border border-border" />
        <div className="orion-skeleton h-[60px] shrink-0 rounded-card border border-border" />
      </div>
      <div className="flex w-[372px] shrink-0 flex-col gap-2">
        <div className="orion-skeleton h-[150px] rounded-card border border-border" />
        <div className="orion-skeleton h-[184px] rounded-card border border-border" />
        <div className="orion-skeleton h-[118px] rounded-card border border-border" />
      </div>
    </div>
  );
}

/**
 * Page « Air & confort » : températures et historique, CO₂, humidité, bruit,
 * pression, conseil unique et réglage des alertes. Tout tient sans défilement
 * à 1 100 × 640 ; le téléphone repasse en une colonne défilante.
 */
export default function AirPage() {
  const isPhone = useIsPhone();
  const syncNetatmo = useOrionStore((state) => state.syncNetatmo);
  const weather = useWeatherStore((state) => state.data);
  const syncWeather = useWeatherStore((state) => state.syncWeather);
  const { data, simulated, disconnected, syncing } = useAirData();

  const [metric, setMetric] = useState('indoorTemp');
  const [period, setPeriod] = useState('24h');

  useEffect(() => {
    syncWeather();
  }, [syncWeather]);

  const enabled = Boolean(data) && !simulated;
  const indoor24 = useAirHistory('indoorTemp', '24h', { simulated, enabled });
  const outdoor24 = useAirHistory('outdoorTemp', '24h', { simulated, enabled });
  const co224 = useAirHistory('co2', '24h', { simulated, enabled });
  const chartIndoor = useAirHistory('indoorTemp', period, { simulated, enabled });
  const chartOutdoor = useAirHistory('outdoorTemp', period, { simulated, enabled });
  const chartCo2 = useAirHistory('co2', period, { simulated, enabled });
  const chartHumidity = useAirHistory('indoorHumidity', period, { simulated, enabled });

  const co2History = co224.points;

  const advice = useMemo(
    () => airAdvice(data ?? {}, { co2History }),
    [data, co2History]
  );

  const series = useMemo(() => {
    if (metric === 'co2') {
      return [{ id: 'co2', label: 'CO₂', color: '#9d85ff', points: chartCo2.points }];
    }
    if (metric === 'indoorHumidity') {
      return [
        { id: 'humidity', label: 'Humidité', color: '#4ade80', points: chartHumidity.points },
      ];
    }
    return [
      { id: 'indoor', label: 'Intérieur', color: '#f5b453', points: chartIndoor.points },
      { id: 'outdoor', label: 'Extérieur', color: '#7dd3fc', points: chartOutdoor.points },
    ];
  }, [metric, chartCo2.points, chartHumidity.points, chartIndoor.points, chartOutdoor.points]);

  const chartState =
    metric === 'co2'
      ? chartCo2
      : metric === 'indoorHumidity'
        ? chartHumidity
        : combinedStatus([chartIndoor, chartOutdoor]);

  const co2Info = co2Level(data?.co2);
  const stationLine = simulated
    ? `Station Netatmo simulée · ${relativeReleve(data?.lastSeen)}`
    : disconnected
      ? 'Station Netatmo · injoignable'
      : syncing && !data
        ? 'Station Netatmo · synchronisation…'
        : `Station Netatmo · ${relativeReleve(data?.lastSeen)}`;

  const header = (
    <header className="flex shrink-0 items-center justify-between gap-3 px-4 pb-1 pt-2">
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-text">
          Air &amp; confort
        </h1>
        {simulated && (
          <span className="rounded-full border border-[#f5b45366] bg-[#f5b45314] px-2 py-0.5 text-[10px] font-semibold text-[#f5d19b]">
            Valeurs simulées
          </span>
        )}
      </div>
      <p className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-muted-2">
        <Wind size={12} aria-hidden="true" className="shrink-0" />
        <span className="truncate">{stationLine}</span>
      </p>
    </header>
  );

  if (disconnected) {
    return (
      <div className="orion-home relative flex h-full min-h-0 w-full flex-col overflow-hidden text-text">
        {header}
        <div className="flex min-h-0 flex-1 items-center justify-center p-4">
          <section className="w-full max-w-md rounded-panel border border-[#f5b45366] bg-surface p-5 text-center">
            <p className="text-[16px] font-semibold text-text">Station Netatmo injoignable</p>
            <p className="mt-2 text-[12px] leading-5 text-muted">
              Vérifiez le serveur local et la connexion de la station, puis relancez la
              synchronisation. Aucune mesure ne sera inventée.
            </p>
            <button
              type="button"
              onClick={() => syncNetatmo?.()}
              className="mx-auto mt-4 flex min-h-11 items-center gap-2 rounded-field border border-[#f5b45366] bg-[#f5b45314] px-4 text-[12px] font-semibold text-[#f5d19b] transition-colors hover:bg-[#f5b45324]"
            >
              <RefreshCw size={15} aria-hidden="true" />
              Réessayer
            </button>
          </section>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="orion-home relative flex h-full min-h-0 w-full flex-col overflow-hidden text-text">
        {header}
        <PageSkeleton />
      </div>
    );
  }

  const tempCard = (
    <AirTempCard
      data={data}
      metric={metric}
      onMetric={setMetric}
      period={period}
      onPeriod={setPeriod}
      indoor24={indoor24}
      outdoor24={outdoor24}
      series={series}
      chartStatus={chartState.status}
      chartError={chartState.error}
      isPhone={isPhone}
    />
  );

  return (
    <div className="orion-home relative flex h-full min-h-0 w-full flex-col overflow-hidden text-text">
      {header}

      {isPhone ? (
        <div className="orion-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-[calc(16px+var(--safe-bottom))]">
          {tempCard}
          <AirSensorsCard />
          <Co2Gauge co2={data.co2} level={co2Info} />
          <ComfortGrid data={data} weather={weather} />
          <AirAdvice advice={advice} />
          <AirAlertsCard />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-3 px-4 pb-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {tempCard}
            <AirSensorsCard />
            <AirAdvice advice={advice} />
          </div>

          <aside aria-label="Détail de l’air" className="flex w-[372px] shrink-0 flex-col gap-2">
            <Co2Gauge co2={data.co2} level={co2Info} />
            <ComfortGrid data={data} weather={weather} />
            <AirAlertsCard />
          </aside>
        </div>
      )}
    </div>
  );
}
