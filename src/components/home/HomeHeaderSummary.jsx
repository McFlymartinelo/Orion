import { Fragment, useEffect, useMemo, useState } from 'react';
import useOrionStore from '../../store/useOrionStore';
import useWeatherStore from '../../store/useWeatherStore';
import { LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { estimateConsumption } from '../../data/energy';

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});
const HOUR_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit' });

const CONDITION_WORDS = {
  clear: 'ciel dégagé',
  partly: 'peu nuageux',
  cloudy: 'nuageux',
  rain: 'pluie',
  drizzle: 'bruine',
  fog: 'brouillard',
  snow: 'neige',
  storm: 'orage',
  night: 'nuit',
};

function useClock(intervalMs = 15000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function greeting(hour) {
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

function StatusDot({ state }) {
  const tone =
    state === 'online'
      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
      : state === 'syncing'
        ? 'bg-[#7c5cff] animate-pulse'
        : state === 'offline'
          ? 'bg-[#f5b453] shadow-[0_0_8px_#f5b453]'
          : 'bg-muted-2/50';
  return <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone}`} aria-hidden="true" />;
}

/**
 * Résumé de l'accueil simplifié : titre (« Bonsoir — … ») et phrase de contexte
 * recalculés depuis l'état réel des appareils (lumières, puissance, clim, météo).
 * L'en-tête commun est rendu séparément par `AppHeader` ; la variante compacte
 * reste utilisée sur téléphone, où l'en-tête desktop n'est pas affiché.
 */
export default function HomeHeaderSummary({ variant = 'full' }) {
  const now = useClock();
  const devices = useOrionStore((s) => s.devices);
  const netatmo = useOrionStore((s) => s.netatmo);
  const hue = useOrionStore((s) => s.hue);
  const kasa = useOrionStore((s) => s.kasa);
  const midea = useOrionStore((s) => s.midea);
  const tuya = useOrionStore((s) => s.tuya);
  const yeelight = useOrionStore((s) => s.yeelight);
  const alexa = useOrionStore((s) => s.alexa);
  const zigbee = useOrionStore((s) => s.zigbee);
  const outdoorCondition = useOrionStore((s) => s.outdoorCondition);
  const weatherData = useWeatherStore((s) => s.data);
  const weatherStatus = useWeatherStore((s) => s.status);
  const weatherError = useWeatherStore((s) => s.error);
  const syncWeather = useWeatherStore((s) => s.syncWeather);

  useEffect(() => {
    // Sur ordinateur/tablette, AppHeader déclenche déjà la météo.
    if (variant === 'compact') syncWeather();
  }, [syncWeather, variant]);

  const services = useMemo(
    () => [
      { id: 'netatmo', service: netatmo },
      { id: 'zigbee', service: zigbee },
      { id: 'hue', service: hue },
      { id: 'kasa', service: kasa },
      { id: 'midea', service: midea },
      { id: 'tuya', service: tuya },
      { id: 'yeelight', service: yeelight },
      { id: 'alexa', service: alexa },
      {
        id: 'weather',
        service: {
          connected: weatherStatus === 'ready',
          syncing: weatherStatus === 'loading',
          error: weatherStatus === 'error' ? weatherError ?? 'Indisponible' : null,
        },
      },
    ],
    [netatmo, zigbee, hue, kasa, midea, tuya, yeelight, alexa, weatherStatus, weatherError]
  );

  const onlineCount = services.filter((s) => s.service.connected).length;
  const offlineCount = services.filter(
    (s) => !s.service.connected && Boolean(s.service.error)
  ).length;
  const servicesTone =
    offlineCount > 0
      ? 'border-[#f5b45366] bg-[#f5b45314] text-[#f5d19b]'
      : onlineCount > 0
        ? 'border-[#53dfa055] bg-[#16332c77] text-[#80efb9]'
        : 'border-border bg-surface text-muted';

  const lightsOn = useMemo(
    () =>
      Object.values(devices).filter(
        (device) => LIGHT_DEVICE_TYPES.has(device.type) && device.on
      ),
    [devices]
  );
  const estimate = useMemo(() => estimateConsumption(devices), [devices]);
  const clim = devices['clim-mobile'];
  const tvDevice = devices['tv'];

  const outdoorTemp = weatherData?.current?.temp ?? netatmo.outdoorTemp;
  const rainHour = useMemo(() => {
    const hourly = weatherData?.hourly;
    if (!Array.isArray(hourly)) return null;
    return hourly.find((hour) => (hour.precipProb ?? 0) >= 45) ?? null;
  }, [weatherData]);

  const statusTitle = lightsOn.length
    ? `${lightsOn.length} lumière${lightsOn.length > 1 ? 's' : ''} allumée${lightsOn.length > 1 ? 's' : ''}`
    : clim?.on
      ? 'la clim tourne'
      : 'la maison est calme';

  // Le titre porte déjà le nombre de lumières : la phrase commence au segment
  // suivant pour éviter la répétition « 13 lumières · 13 lumières… ».
  const titleMentionsClim = lightsOn.length === 0 && Boolean(clim?.on);
  const segments = [];
  if (Number.isFinite(estimate.totalW)) {
    segments.push({
      key: 'power',
      node: <span>{`${Math.round(estimate.totalW)}\u00A0W consommés`}</span>,
    });
  }
  if (clim && !titleMentionsClim) {
    segments.push({
      key: 'clim',
      node: <span>{clim.on ? 'Clim en marche' : 'Clim en veille'}</span>,
    });
  }
  if (tvDevice?.on) {
    segments.push({ key: 'tv', node: <span>TV allumée</span> });
  }
  if (outdoorTemp != null) {
    segments.push({
      key: 'weather',
      node: (
        <span>
          {Math.round(outdoorTemp)}° dehors
          {rainHour ? `, pluie vers ${HOUR_FORMAT.format(new Date(rainHour.at))}\u00A0h` : ''}
        </span>
      ),
    });
  }
  if (weatherStatus === 'error' && !weatherData && outdoorTemp == null) {
    segments.push({
      key: 'weather-retry',
      node: (
        <button
          type="button"
          onClick={() => syncWeather({ force: true })}
          className="-my-2 inline-flex min-h-11 items-center gap-1 rounded-full border border-[#f5b45355] px-2 text-[13px] text-[#f5d19b] transition-colors hover:bg-[#f5b4531a]"
        >
          Météo indisponible · Réessayer
        </button>
      ),
    });
  }

  if (variant === 'compact') {
    const shortDate = SHORT_DATE_FORMAT.format(now);
    const shortDateDisplay = shortDate.charAt(0).toUpperCase() + shortDate.slice(1);
    const conditionLabel = weatherData?.current?.label
      ? weatherData.current.label.toLowerCase()
      : CONDITION_WORDS[outdoorCondition] ?? null;
    const weatherLine = [
      Number.isFinite(outdoorTemp) ? `${Math.round(outdoorTemp)}°` : null,
      conditionLabel,
    ]
      .filter(Boolean)
      .join(' ');
    const statusLabel =
      offlineCount > 0
        ? `${offlineCount} hors ligne`
        : onlineCount > 0
          ? 'En ligne'
          : 'Mode simulé';

    return (
      <header className="flex shrink-0 items-start justify-between gap-3 px-4 pb-1 pt-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium leading-4 text-muted-2">
            {shortDateDisplay}
            {weatherLine ? ` · ${weatherLine}` : ''}
          </p>
          <h1 className="mt-1 text-[24px] font-semibold leading-7 tracking-[-0.02em] text-text">
            {greeting(now.getHours())}
          </h1>
        </div>
        <span
          className={`mt-0.5 flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium ${servicesTone}`}
        >
          <StatusDot
            state={offlineCount > 0 ? 'offline' : onlineCount > 0 ? 'online' : 'idle'}
          />
          {statusLabel}
        </span>
      </header>
    );
  }

  return (
    <div className="orion-home-title-wrap shrink-0 px-4 pb-2 pt-2 lg:pb-1.5 lg:pt-1">
      <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-text sm:text-[30px]">
        {greeting(now.getHours())} — {statusTitle}
      </h1>
      {segments.length > 0 ? (
        <p className="orion-home-summary mt-1 flex flex-wrap items-center text-[13px] leading-5 text-muted sm:text-[15px]">
          {segments.map((segment, index) => (
            <Fragment key={segment.key}>
              {index > 0 && (
                <span aria-hidden="true" className="mx-1.5 text-muted-2">
                  ·
                </span>
              )}
              {segment.node}
            </Fragment>
          ))}
        </p>
      ) : (
        <div
          className="orion-home-summary mt-2 h-4 w-[min(460px,70%)] rounded-full orion-skeleton"
          aria-hidden="true"
        />
      )}
    </div>
  );
}
