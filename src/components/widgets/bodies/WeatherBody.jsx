import { useEffect } from 'react';
import { Cloud, CloudRain, CloudSun, Moon, Snowflake } from 'lucide-react';
import useOrionStore from '../../../store/useOrionStore';
import useWeatherStore from '../../../store/useWeatherStore';
import { fmtTemp } from './bodyUtils';

const WEATHER_ICONS = {
  clear: CloudSun,
  partly: CloudSun,
  cloudy: Cloud,
  fog: Cloud,
  drizzle: CloudRain,
  rain: CloudRain,
  snow: Snowflake,
  storm: CloudRain,
};

const HOUR_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit' });

/**
 * Météo détaillée : condition, températures et prévisions horaires.
 * @param {{ bh: number, mobile?: boolean }} props
 */
export default function WeatherBody({ bh, mobile }) {
  const netatmo = useOrionStore((s) => s.netatmo);
  const data = useWeatherStore((s) => s.data);
  const error = useWeatherStore((s) => s.error);
  const syncWeather = useWeatherStore((s) => s.syncWeather);

  useEffect(() => {
    syncWeather();
    const id = setInterval(() => syncWeather({ force: true }), 15 * 60 * 1000);
    return () => clearInterval(id);
  }, [syncWeather]);

  const current = data?.current;
  const daily = data?.daily;
  const temp = current?.temp ?? netatmo.outdoorTemp;
  const feels = current?.feels;
  const label =
    current?.label ??
    (netatmo.connected ? 'Station Netatmo' : error ? 'Prévisions indisponibles' : 'Chargement…');
  const Icon =
    current?.isDay === false && (current?.condition === 'clear' || current?.condition === 'partly')
      ? Moon
      : WEATHER_ICONS[current?.condition] ?? Cloud;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex min-w-0 items-start gap-2">
        <Icon
          size={mobile ? 26 : 21}
          className={`shrink-0 ${current?.isDay === false ? 'text-indigo-300' : 'text-sky-300'}`}
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1">
          <p className="orion-watts truncate font-display text-xl font-bold leading-6 tabular-nums text-white">
            {fmtTemp(temp)}
          </p>
          <p className="truncate text-[10px] text-slate-400">{label}</p>
        </div>
        <div className="shrink-0 text-right text-[9px] leading-4 text-slate-500">
          {feels != null && <p>Ressenti {fmtTemp(feels)}</p>}
          {daily && (
            <p>
              Min {fmtTemp(daily.min)} · Max {fmtTemp(daily.max)}
            </p>
          )}
        </div>
      </div>
      {bh >= 64 && data?.hourly?.length > 0 && (
        <div className="grid grid-cols-4 gap-1">
          {data.hourly.slice(0, 4).map((hour) => (
            <div
              key={hour.at}
              className="min-w-0 rounded-lg border border-white/10 bg-white/[0.03] px-1 py-0.5 text-center"
            >
              <p className="text-[8px] leading-3 text-slate-500">
                {HOUR_FORMAT.format(new Date(hour.at))}
              </p>
              <p className="text-[10px] font-semibold leading-4 text-slate-200">
                {hour.temp != null ? `${Math.round(hour.temp)}°` : '—'}
              </p>
              <p className="text-[8px] leading-3 text-sky-300">
                {hour.precipProb != null ? `${Math.round(hour.precipProb)}%` : '—'}
              </p>
            </div>
          ))}
        </div>
      )}
      {bh >= 64 && !data?.hourly?.length && (
        <p className="text-[9px] leading-snug text-slate-500">
          {error ? 'Service météo indisponible.' : 'Prévisions en cours de chargement…'}
        </p>
      )}
    </div>
  );
}
